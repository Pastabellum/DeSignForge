using System;
using System.Diagnostics;
using System.IO;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

partial class Library {
    string availableTag;
    readonly CancellationTokenSource updateLifetime = new CancellationTokenSource();

    void ConnectUpdates(bool justUpdated) {
        w.Closed += (s,e) => updateLifetime.Cancel();
        w.Loaded += async (s,e) => await CheckUpdates(justUpdated);
        B("UpdateAll").Click += async (s,e) => {
            if (availableTag == null) await CheckUpdates(false);
            else Safe(InstallUpdate);
        };
    }

    // Keep network access and package validation out of the UI thread.
    static string UpdateCommand(string folder, string args, int seconds, CancellationToken cancel) {
        var info = new ProcessStartInfo(Path.Combine(folder,"PDF","python.exe"),"-B Update.py "+args) {
            UseShellExecute=false, WorkingDirectory=folder, CreateNoWindow=true,
            RedirectStandardOutput=true, RedirectStandardError=true
        };
        cancel.ThrowIfCancellationRequested();
        using (var child = Process.Start(info)) {
            var output = child.StandardOutput.ReadToEndAsync();
            var errors = child.StandardError.ReadToEndAsync();
            var timer = Stopwatch.StartNew();
            while (!child.WaitForExit(150)) {
                if (!cancel.IsCancellationRequested && timer.Elapsed.TotalSeconds < seconds) continue;
                // Only the reader/downloader can be cancelled. Never interrupt Setup during a swap.
                if (!child.HasExited) child.Kill();
                cancel.ThrowIfCancellationRequested();
                throw new TimeoutException("GitHub timed out. Try again later.");
            }
            Task.WaitAll(output,errors);
            string reply = output.Result.Trim();
            if (reply.StartsWith("ERROR ")) throw new IOException(reply.Substring(6));
            if (child.ExitCode != 0) throw new IOException("The update helper failed. Check the Studio installation.");
            return reply;
        }
    }

    void UpdateButton(string message, string tip) {
        bool ready = availableTag != null;
        Say("UpdateStatus",message);
        UI<TextBlock>("UpdateStatus").ToolTip=tip;
        var button = B("UpdateAll");
        button.Content = ready ? "Update everything" : "Check for updates";
        button.ToolTip = tip;
        if(ready)button.Foreground=Brushes.White;
        else button.SetResourceReference(Control.ForegroundProperty,"RailText");
        button.SetResourceReference(Control.BackgroundProperty,ready ? "Accent" : "RailActive");
        button.FontWeight=ready ? FontWeights.SemiBold : FontWeights.Normal;
        button.IsEnabled = true;
    }

    async Task CheckUpdates(bool justUpdated) {
        B("UpdateAll").IsEnabled = false;
        Say("UpdateStatus",justUpdated ? "Update installed. Checking…" : "Checking for updates…");
        try {
            string reply = await Task.Run(() => UpdateCommand(root,"--check",30,updateLifetime.Token));
            if (!w.IsVisible) return;
            if (reply=="CURRENT") {
                UpdateButton(justUpdated ? "Updated on this PC" : "Up to date","Check GitHub for a newer Studio release.");
                return;
            }
            var result = Regex.Match(reply,@"\AAVAILABLE (v[0-9]+\.[0-9]+\.[0-9]+(?:-rc\.[0-9]+)?)\z");
            if (!result.Success) throw new IOException("Unexpected version response.");
            availableTag = result.Groups[1].Value;
            UpdateButton(availableTag.Replace("-rc."," RC")+" available",
                "Close Illustrator first. Update Studio, ProofPress, the panel, Chrome and Start Job on this PC. Studio will restart.");
        } catch (Exception e) {
            if (w.IsVisible) UpdateButton(justUpdated ? "Installed. Check later." : "Couldn't check GitHub",e.GetBaseException().Message);
        }
    }

    void CheckUpdateIdle() {
        if (chosen != null && Input("Tags").Text != Tag(chosen))
            throw new InvalidOperationException("Save your tag edits before updating.");
        if (sending || !B("Rescan").IsEnabled || w.OwnedWindows.Count > 0)
            throw new InvalidOperationException("Finish the current task and close other Studio windows before updating.");
        if (Process.GetProcessesByName("Illustrator").Length > 0)
            throw new InvalidOperationException("Save your work and close Illustrator, then click Update everything again.");
        if (Process.GetProcessesByName("DeSignForge").Length > 1 || Process.GetProcessesByName("Job").Length > 0)
            throw new InvalidOperationException("Close any other Studio copies and finish Start Job transfers before updating.");
    }

    void InstallUpdate() {
        string homeDir = Path.Combine(Environment.GetEnvironmentVariable("LOCALAPPDATA"),"DeSignForge");
        string managed = Path.Combine(homeDir,"Studio");
        if (!String.Equals(new DirectoryInfo(root).FullName.TrimEnd('\\'),managed,StringComparison.OrdinalIgnoreCase)
            || !File.Exists(Path.Combine(managed,".studio-install")))
            throw new InvalidOperationException("Open the installed DeSignForge Studio shortcut. For a first install, run Install or Update.cmd and choose 4.");
        CheckUpdateIdle();
        var dialog = new Window { Owner=w, Title="DeSignForge Studio", Width=440, SizeToContent=SizeToContent.Height,
            ResizeMode=ResizeMode.NoResize, WindowStartupLocation=WindowStartupLocation.CenterOwner };
        var body = new StackPanel { Margin=new Thickness(24) };
        dialog.Content=body;
        body.Children.Add(new TextBlock { Text="Downloading and checking "+availableTag,FontSize=17,FontWeight=FontWeights.SemiBold });
        body.Children.Add(new ProgressBar { IsIndeterminate=true,Height=5,Margin=new Thickness(0,16,0,16),Foreground=ThemeBrush("Accent") });
        body.Children.Add(new TextBlock { Text="Studio will restart after updating this PC. Keep Illustrator closed and wait to start new jobs.",TextWrapping=TextWrapping.Wrap });
        var cancel = new Button { Content="Cancel",IsCancel=true,HorizontalAlignment=HorizontalAlignment.Right,
            Padding=new Thickness(20,5,20,5),Margin=new Thickness(0,18,0,0) };
        body.Children.Add(cancel);
        string ready = null;
        var stop = new CancellationTokenSource();
        dialog.Closed += (s,e) => stop.Cancel();
        dialog.Loaded += async (s,e) => {
            try {
                string reply=await Task.Run(() => UpdateCommand(root,"--prepare "+availableTag,300,stop.Token));
                if (!dialog.IsVisible) return;
                var result=Regex.Match(reply,@"\AREADY (dsf-[0-9a-f]{32}) (DeSignForge-[0-9]+\.[0-9]+(?:\.[0-9]+)?(?:-RC[0-9]+)?)\z");
                if (!result.Success) throw new IOException("Unexpected installer response.");
                ready=Path.Combine(homeDir,"Updates",result.Groups[1].Value,result.Groups[2].Value);
                dialog.DialogResult=true;
            } catch (Exception ex) {
                if (!dialog.IsVisible) return;
                MessageBox.Show(dialog,ex.GetBaseException().Message,"Update stopped");
                availableTag=null;
                UpdateButton("Update stopped","Check GitHub again to retry.");
                dialog.DialogResult=false;
            }
        };
        if (dialog.ShowDialog() != true) return;
        CheckUpdateIdle();
        if (!File.Exists(Path.Combine(ready,"Setup.py"))) throw new IOException("The verified installer is missing. Try again.");
        // Run from the extracted package so the executing runtime cannot lock the installed files.
        var setup=new ProcessStartInfo(Path.Combine(ready,"PDF","python.exe"),
            "-B Setup.py --update-all "+Process.GetCurrentProcess().Id) {
            WorkingDirectory=ready, UseShellExecute=false, CreateNoWindow=true
        };
        using (var installer=Process.Start(setup)) {
            if (installer == null) throw new IOException("Could not start the installer.");
        }
        w.Close();
    }
}
