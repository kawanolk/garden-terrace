// 見本: 庭園テラス.exe を、自分のアプリの窓の中に入れて、ボタンで動かす(C#・Windowsフォーム)
// 組み立て方: C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /target:winexe /codepage:65001 host.cs
// 使い方:     host.exe <庭園テラス.exe の場所>
using System;
using System.Diagnostics;
using System.Drawing;
using System.Text;
using System.Windows.Forms;

class Host : Form {
    Process garden;
    readonly Panel room = new Panel { Dock = DockStyle.Fill }; // 屋敷を入れる所。広さは勝手に合う
    readonly Label heard = new Label { AutoSize = true, Padding = new Padding(8) };

    Host(string exe) {
        Text = "組み込みの見本"; ClientSize = new Size(1100, 700); Controls.Add(room);
        var bar = new FlowLayoutPanel { Dock = DockStyle.Top, AutoSize = true }; Controls.Add(bar);
        foreach (var w in new[] { "館内|view|hall", "全景|view|lobby", "夜|time|night", "昼|time|day", "雪|weather|snow", "撮る|shot|" }) {
            var p = w.Split('|'); var b = new Button { Text = p[0], AutoSize = true }; b.Click += (s, e) => Say(p[1], p[2]); bar.Controls.Add(b);
        }
        bar.Controls.Add(heard);
        Shown += (s, e) => Open(exe); FormClosing += (s, e) => Say("close", "");
    }
    void Open(string exe) {
        garden = new Process { StartInfo = new ProcessStartInfo(exe, "--parent " + room.Handle + " --open \"time=evening&ui=0\"") {
            UseShellExecute = false, RedirectStandardInput = true, RedirectStandardOutput = true, StandardOutputEncoding = Encoding.UTF8 } };
        garden.OutputDataReceived += (s, e) => { if (e.Data != null && IsHandleCreated) BeginInvoke(new Action(() => heard.Text = e.Data)); }; // 屋敷からの知らせ
        garden.Start(); garden.BeginOutputReadLine();
    }
    void Say(string word, string value) { // 言葉を1行で送る。文字コードはUTF-8
        if (garden == null || garden.HasExited) return;
        var b = Encoding.UTF8.GetBytes("{\"garden\":\"" + word + "\",\"value\":\"" + value + "\"}\n");
        garden.StandardInput.BaseStream.Write(b, 0, b.Length); garden.StandardInput.BaseStream.Flush();
    }
    [STAThread] static void Main(string[] a) { Application.EnableVisualStyles(); Application.Run(new Host(a[0])); }
}
