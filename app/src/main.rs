// 庭園テラス.exe。屋敷を1つの窓で開く。描く仕組みは、Windowsに入っているWebView2を借りる。屋敷の中身は全部このexeの中にあり、ネットにはつながず、ポートも開かない。
// ほかのアプリの窓の中へ入れて、言葉で動かすこともできる(app/README.md)
#![windows_subsystem = "windows"]
use serde_json::{json, Value};
use std::{borrow::Cow, env, ffi::c_void, fs, io::{BufRead, ErrorKind, Write}, path::PathBuf, process::Command, thread, time::{Duration, Instant}};
use tao::{
    dpi::{LogicalSize, PhysicalPosition, PhysicalSize},
    event::{ElementState, Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder},
    keyboard::KeyCode,
    platform::windows::{IconExtWindows, WindowBuilderExtWindows},
    window::{Fullscreen, Icon, Window, WindowBuilder},
};
use wry::{http::{Request, Response}, NewWindowResponse, WebContext, WebViewBuilder, WebViewBuilderExtWindows};
include!(concat!(env!("OUT_DIR"), "/files.rs")); // FILES: 屋敷の中身(名前と中身)

#[link(name = "user32")]
extern "system" {
    fn IsWindow(h: isize) -> i32;
    fn GetClientRect(h: isize, r: *mut [i32; 4]) -> i32;
    fn SystemParametersInfoW(what: u32, n: u32, to: *mut c_void, how: u32) -> i32;
    fn MessageBoxW(h: isize, text: *const u16, title: *const u16, kind: u32) -> i32;
}

enum Ask { Order(Value), Ready, Full, Close }
struct Opt { parent: Option<isize>, talk: bool, open: String, shots: PathBuf }

fn options() -> Opt {
    let a: Vec<String> = env::args().skip(1).collect(); let after = |k: &str| a.iter().position(|x| x == k).and_then(|i| a.get(i + 1)).cloned();
    let parent = after("--parent").map(|v| v.parse().ok().filter(|h| unsafe { IsWindow(*h) != 0 }).unwrap_or_else(|| { tell(json!({ "garden": "error", "value": "--parent の窓が見つかりません" })); std::process::exit(2) }));
    Opt {
        parent, talk: parent.is_some() || a.iter().any(|x| x == "--talk"),
        open: after("--open").unwrap_or_default().chars().filter(|c| c.is_ascii_alphanumeric() || "=&_-".contains(*c)).collect(),
        shots: after("--shots").map(PathBuf::from).unwrap_or_else(|| dirs::picture_dir().or_else(dirs::home_dir).unwrap_or_default().join("庭園テラス")),
    }
}
fn tell(m: Value) { let mut o = std::io::stdout().lock(); let _ = writeln!(o, "{m}").and_then(|_| o.flush()); } // 組み込んだ先へ、1行に1つずつ知らせる
fn room(parent: isize) -> PhysicalSize<u32> { let mut r = [0; 4]; unsafe { GetClientRect(parent, &mut r) }; PhysicalSize::new(r[2].max(0) as u32, r[3].max(0) as u32) } // 親の窓の、中の広さ
// Windowsの「ポインターの速度」(1〜20、標準10)が、動きを何倍にしているか。視点はマウスから直に読むので、ここで合わせる
fn gain() -> f32 { let mut n = 10i32; unsafe { SystemParametersInfoW(0x70, 0, &mut n as *mut _ as *mut c_void, 0) }; let n = n.clamp(1, 20) as f32; if n < 3.0 { n / 32.0 } else if n <= 10.0 { (n - 2.0) / 8.0 } else { 1.0 + (n - 10.0) / 4.0 } }

fn serve(path: &str) -> Response<Cow<'static, [u8]>> {
    let name = match path.trim_start_matches('/') { "" => "index.html", n => n }; let hit = FILES.iter().find(|(n, _)| *n == name);
    let kind = match name.rsplit('.').next().unwrap_or("") { "html" => "text/html; charset=utf-8", "js" | "mjs" => "text/javascript", "css" => "text/css", "wasm" => "application/wasm", "glb" => "model/gltf-binary", "jpg" => "image/jpeg", "png" => "image/png", "json" => "application/json", _ => "application/octet-stream" };
    Response::builder().status(if hit.is_some() { 200 } else { 404 }).header("Content-Type", kind).body(Cow::Borrowed(hit.map_or(&b""[..], |(_, b)| *b))).unwrap()
}

fn decode(s: &str) -> Option<Vec<u8>> { // base64
    let (mut out, mut acc, mut n) = (Vec::with_capacity(s.len() / 4 * 3), 0u32, 0);
    for c in s.bytes() {
        let v = match c { b'A'..=b'Z' => c - b'A', b'a'..=b'z' => c - b'a' + 26, b'0'..=b'9' => c - b'0' + 52, b'+' => 62, b'/' => 63, b'=' => break, _ => return None };
        acc = acc << 6 | v as u32; n += 6; if n >= 8 { n -= 8; out.push((acc >> n) as u8); acc &= (1 << n) - 1; }
    }
    Some(out)
}
fn keep(m: &Value, dir: &PathBuf) -> Option<String> { // 撮った絵を置く。名前は使える字だけにして、置き場所の外へは書かない
    let name: String = m["name"].as_str()?.chars().filter(|c| c.is_alphanumeric() || "-_.".contains(*c)).take(80).collect(); let stem = name.strip_suffix(".png")?.trim_matches('.'); if stem.is_empty() { return None; }
    let bytes = decode(m["data"].as_str()?.strip_prefix("data:image/png;base64,")?)?; fs::create_dir_all(dir).ok()?; let to = dir.join(format!("{stem}.png")); fs::write(&to, bytes).ok()?; Some(to.display().to_string())
}

const SCRIPT: &str = "addEventListener('contextmenu', (e) => { if (!e.target.closest('textarea')) e.preventDefault(); }); addEventListener('keydown', (e) => { if (e.key === 'F11') { e.preventDefault(); if (!e.repeat) window.ipc.postMessage('{\"garden\":\"full\"}'); } }, true);";

fn main() {
    let opt = options(); let events = EventLoopBuilder::<Ask>::with_user_event().build(); let line = events.create_proxy();
    let icon = Icon::from_resource(1, None).ok(); let b = WindowBuilder::new().with_title("庭園テラス");
    let b = match opt.parent {
        Some(p) => b.with_parent_window(p).with_decorations(false).with_undecorated_shadow(false).with_position(PhysicalPosition::new(0, 0)).with_inner_size(room(p)).with_focused(false),
        None => b.with_window_icon(icon.clone()).with_taskbar_icon(icon).with_inner_size(LogicalSize::new(1440.0, 860.0)).with_min_inner_size(LogicalSize::new(480.0, 360.0)).with_maximized(true),
    };
    let window = match b.build(&events) { Ok(w) => w, Err(e) => return fail(&opt, &format!("窓を開けませんでした。\n\n{e}")) };
    if opt.talk { let to = events.create_proxy(); thread::spawn(move || listen(|a| to.send_event(a).is_ok())); }

    let mut ctx = WebContext::new(dirs::data_local_dir().map(|d| d.join("maid-garden-terrace"))); // 設定(読み込み・見回す速さ)の記録
    let (talk, shots) = (opt.talk, opt.shots.clone());
    let made = WebViewBuilder::new_with_web_context(&mut ctx)
        .with_background_color((255, 250, 242, 255))
        .with_focused(opt.parent.is_none())
        .with_custom_protocol("garden".into(), |_, r| serve(r.uri().path()))
        .with_navigation_handler(|u| u.starts_with("http://garden.localhost/") || u.starts_with("garden://localhost/")) // 屋敷の外のページは開かない
        .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
        .with_browser_accelerator_keys(false)
        .with_initialization_script(format!("window.mouseGain = {};{SCRIPT}", gain()))
        .with_ipc_handler(move |r: Request<String>| {
            let Ok(m) = serde_json::from_str::<Value>(r.body()) else { return };
            let _ = line.send_event(match m["garden"].as_str() {
                Some("ready") => { if talk { tell(json!({ "garden": "ready" })); } Ask::Ready }
                Some("shot") => { let path = keep(&m, &shots); if talk { tell(json!({ "garden": "saved", "value": path })); } Ask::Order(json!({ "garden": "saved", "value": path })) }
                Some("folder") => { if fs::create_dir_all(&shots).is_ok() { let _ = Command::new("explorer.exe").arg(&shots).spawn(); } return }
                Some("full") => Ask::Full,
                _ => return,
            });
        })
        .with_url(format!("garden://localhost/index.html?{}", opt.open))
        .build(&window);
    let view = match made { Ok(v) => v, Err(e) => return fail(&opt, &format!("画面を開けませんでした。「Microsoft Edge WebView2 ランタイム」が入っているか確かめてください。\n\n{e}")) };

    let (mut wait, mut shown, mut next) = (Some(vec![]), true, Instant::now()); // wait: 開き終わる前に届いた言葉
    let say = move |v: &wry::WebView, m: &Value| { let _ = v.evaluate_script(&format!("window.garden?.({}, {})", m["garden"], m["value"])); };
    events.run(move |e, _, flow| {
        *flow = ControlFlow::Wait; let mut show = shown;
        if let Some(p) = opt.parent { // 親の窓に合わせて広さを変え、親がなくなったら終わる
            if Instant::now() >= next { next = Instant::now() + Duration::from_millis(100); if unsafe { IsWindow(p) } == 0 { *flow = ControlFlow::Exit; return; } let s = room(p); show = s.width > 0 && s.height > 0; if show && s != window.inner_size() { window.set_inner_size(s); } }
            *flow = ControlFlow::WaitUntil(next);
        }
        match e {
            Event::WindowEvent { event: WindowEvent::CloseRequested | WindowEvent::Destroyed, .. } | Event::UserEvent(Ask::Close) => *flow = ControlFlow::Exit,
            Event::WindowEvent { event: WindowEvent::Resized(_), .. } if opt.parent.is_none() => show = !window.is_minimized(),
            Event::WindowEvent { event: WindowEvent::KeyboardInput { event: k, .. }, .. } if k.physical_key == KeyCode::F11 && k.state == ElementState::Pressed && !k.repeat && opt.parent.is_none() => full(&window),
            Event::UserEvent(Ask::Full) if opt.parent.is_none() => full(&window),
            Event::UserEvent(Ask::Ready) => for m in wait.take().unwrap_or_default() { say(&view, &m); },
            Event::UserEvent(Ask::Order(m)) => match &mut wait { Some(w) => w.push(m), None => say(&view, &m) },
            _ => {}
        }
        if show != shown { shown = show; let _ = view.set_visible(show); } // 見えないあいだは、描くのを止める
    });
}
fn listen(send: impl Fn(Ask) -> bool) { // 組み込んだ先からの言葉。1行に1つ
    for l in std::io::stdin().lock().lines() {
        let l = match l { Ok(l) => l, Err(e) if e.kind() == ErrorKind::InvalidData => continue, Err(_) => break };
        let Ok(m) = serde_json::from_str::<Value>(l.trim_start_matches('\u{feff}')) else { continue };
        if !send(match m["garden"].as_str() { Some("close") => Ask::Close, Some(_) => Ask::Order(m), None => continue }) { break; }
    }
}
fn full(w: &Window) { w.set_fullscreen(if w.fullscreen().is_some() { None } else { Some(Fullscreen::Borderless(None)) }); }
fn fail(opt: &Opt, text: &str) { // 開けないときの知らせ
    if opt.talk { return tell(json!({ "garden": "error", "value": text })); }
    let w = |s: &str| s.encode_utf16().chain([0]).collect::<Vec<u16>>(); unsafe { MessageBoxW(0, w(text).as_ptr(), w("庭園テラス").as_ptr(), 0x10); }
}
