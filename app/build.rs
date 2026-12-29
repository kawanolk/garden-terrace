// npm run build でできた dist の中身と、アイコン・名前・Windowsへの申告を、exe の中へ入れる
use std::{env, fs, path::{Path, PathBuf}};

fn walk(dir: &Path, root: &Path, out: &mut String) {
    let mut all: Vec<PathBuf> = fs::read_dir(dir).unwrap().map(|e| e.unwrap().path()).collect(); all.sort();
    for p in all {
        if p.is_dir() { walk(&p, root, out); continue; }
        out.push_str(&format!("({:?}, include_bytes!({:?})),\n", p.strip_prefix(root).unwrap().to_string_lossy().replace('\\', "/"), p.to_string_lossy()));
    }
}

fn wide(s: &str) -> Vec<u8> { s.encode_utf16().chain([0]).flat_map(u16::to_le_bytes).collect() }
fn pad(b: &mut Vec<u8>) { while b.len() % 4 != 0 { b.push(0); } }
// 版の情報の1段。名前・値・中に入る段
fn node(key: &str, text: bool, value: &[u8], kids: &[Vec<u8>]) -> Vec<u8> {
    let mut b = vec![0; 6]; b.extend(wide(key)); pad(&mut b); b.extend(value); for k in kids { pad(&mut b); b.extend(k); }
    let (n, v) = (b.len() as u16, if text { value.len() / 2 } else { value.len() } as u16); b[..2].copy_from_slice(&n.to_le_bytes()); b[2..4].copy_from_slice(&v.to_le_bytes()); b[4] = text as u8; b
}
fn version() -> Vec<u8> {
    let v: Vec<u32> = env::var("CARGO_PKG_VERSION").unwrap().split('.').map(|n| n.parse().unwrap()).collect(); let (hi, lo) = (v[0] << 16 | v[1], v[2] << 16);
    let fixed: Vec<u8> = [0xFEEF04BD, 0x10000, hi, lo, hi, lo, 0x3F, 0, 0x40004, 1, 0, 0, 0].iter().flat_map(|n: &u32| n.to_le_bytes()).collect();
    let words: Vec<_> = [("FileDescription", "庭園テラス"), ("ProductName", "庭園テラス"), ("FileVersion", &env::var("CARGO_PKG_VERSION").unwrap()), ("OriginalFilename", "庭園テラス.exe")].iter().map(|(k, t)| node(k, true, &wide(t), &[])).collect();
    node("VS_VERSION_INFO", false, &fixed, &[node("StringFileInfo", true, &[], &[node("041104B0", true, &[], &words)]), node("VarFileInfo", true, &[], &[node("Translation", false, &[0x11, 4, 0xB0, 4], &[])])])
}
const MANIFEST: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0">
<dependency><dependentAssembly><assemblyIdentity type="win32" name="Microsoft.Windows.Common-Controls" version="6.0.0.0" processorArchitecture="*" publicKeyToken="6595b64144ccf1df" language="*"/></dependentAssembly></dependency>
<trustInfo xmlns="urn:schemas-microsoft-com:asm.v3"><security><requestedPrivileges><requestedExecutionLevel level="asInvoker" uiAccess="false"/></requestedPrivileges></security></trustInfo>
<compatibility xmlns="urn:schemas-microsoft-com:compatibility.v1"><application><supportedOS Id="{8e0f7a12-bfb3-4fe8-b9a5-48fd50a15a9a}"/></application></compatibility>
<application xmlns="urn:schemas-microsoft-com:asm.v3"><windowsSettings><dpiAwareness xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">PerMonitorV2</dpiAwareness></windowsSettings></application>
</assembly>"#;
// Windowsの資源ファイル(.res)を、道具を使わずに書く
fn resources(icon: &[u8]) -> Vec<u8> {
    let mut b = vec![]; let mut put = |kind: u16, id: u16, data: &[u8]| {
        b.extend((data.len() as u32).to_le_bytes()); b.extend(32u32.to_le_bytes()); for n in [0xFFFF, kind, 0xFFFF, id, 0, 0, 0x1030, 0x0411, 0, 0, 0, 0] { b.extend(u16::to_le_bytes(n)); } b.extend(data); pad(&mut b);
    };
    put(0, 0, &[]); let u = |i: usize| u32::from_le_bytes(icon[i..i + 4].try_into().unwrap()) as usize; let n = icon[4] as usize; let mut group = icon[..6].to_vec();
    for i in 0..n { let e = 6 + i * 16; put(3, i as u16 + 1, &icon[u(e + 12)..u(e + 12) + u(e + 8)]); group.extend(&icon[e..e + 12]); group.extend((i as u16 + 1).to_le_bytes()); }
    put(14, 1, &group); put(16, 1, &version()); put(24, 1, MANIFEST.as_bytes()); b
}

fn main() {
    let (here, out) = (PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap()), PathBuf::from(env::var("OUT_DIR").unwrap()));
    let root = here.join("../dist").canonicalize().expect("dist がありません。先に npm run build を実行してください"); let mut list = String::from("pub static FILES: &[(&str, &[u8])] = &[\n"); walk(&root, &root, &mut list); list.push_str("];\n");
    fs::write(out.join("files.rs"), list).unwrap(); let res = out.join("app.res"); fs::write(&res, resources(&fs::read(here.join("icon.ico")).unwrap())).unwrap();
    println!("cargo:rustc-link-arg-bins={}", res.display()); for p in [root, here.join("icon.ico"), here.join("build.rs")] { println!("cargo:rerun-if-changed={}", p.display()); }
}
