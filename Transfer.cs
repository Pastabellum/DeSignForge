using System;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using System.Diagnostics;
using System.Windows;
using System.Windows.Input;
using System.Windows.Controls;
using System.Runtime.InteropServices;
using System.Reflection;
using System.Linq;
using System.Text;
partial class Library {
 bool sending;
 string SymbolScript(string body,string request){
 const string marker="/*STUDIO_REQUEST*/null";
 if(!body.Contains(marker))throw new Exception("Save Symbol.jsx is out of date. Reinstall Studio.");
 return body.Substring(body.IndexOf('\n')+1).Replace("alert((function(){","(function(){").Replace("}()));","}());").Replace(marker,request);
 }
 string Encoded(string value){return "decodeURIComponent(\""+Uri.EscapeDataString(value).Replace("\"","%22")+"\")";}
 string[] SymbolDialog(string folder,Asset artwork){
 var choices=new[]{"My Symbols","Production Proofing","Hardware","ADA","Safety","Automotive","Customer Logos"}
 .Concat(Directory.GetFiles(folder,"*.ai").Select(p=>Path.GetFileNameWithoutExtension(p)).Where(n=>!string.Equals(n,"My Signs",StringComparison.OrdinalIgnoreCase)))
 .Distinct(StringComparer.OrdinalIgnoreCase).ToArray();
 var dialog=new Window{Owner=w,Title="Save Selection as Symbol",Width=455,SizeToContent=SizeToContent.Height,ResizeMode=ResizeMode.NoResize,WindowStartupLocation=WindowStartupLocation.CenterOwner,Background=Paint("#F2F4F7")};
 var panel=new StackPanel{Margin=new Thickness(22)};dialog.Content=panel;
 panel.Children.Add(new TextBlock{Text="Symbol name",FontWeight=FontWeights.SemiBold});
 var name=new TextBox{Text=artwork==null?"":Path.GetFileNameWithoutExtension(artwork.p),MaxLength=80,Margin=new Thickness(0,5,0,15)};panel.Children.Add(name);
 panel.Children.Add(new TextBlock{Text="Library   /   Choose one or type a new name",FontWeight=FontWeights.SemiBold});
 string last=read("lastSymbolLibrary").FirstOrDefault();
 var pick=new ComboBox{ItemsSource=choices,IsEditable=true,IsTextSearchEnabled=false,Padding=new Thickness(7),Margin=new Thickness(0,5,0,8)};
 pick.Text=choices.FirstOrDefault(c=>string.Equals(c,last,StringComparison.OrdinalIgnoreCase))??choices[0];
 var current=ActivePack();
 if(LocalPack(current))pick.Text=Path.GetFileNameWithoutExtension(current.p);
 else if(category==4&&FilterName()==Mine)pick.Text=Mine;
 panel.Children.Add(pick);
 var hint=new TextBlock{Foreground=Paint("#43566A"),TextWrapping=TextWrapping.Wrap};panel.Children.Add(hint);
 var button=new Button{IsDefault=true,Background=Paint("#73E0BE"),Margin=new Thickness(8,0,0,0)};
 Action update=()=>{
 string n=pick.Text.Trim();
 bool valid=n.Length>0&&n.Length<=65&&n.IndexOfAny(Path.GetInvalidFileNameChars())<0&&!n.EndsWith(".")&&!n.EndsWith(".ai",StringComparison.OrdinalIgnoreCase)&&!string.Equals(n,"My Signs",StringComparison.OrdinalIgnoreCase);
 button.IsEnabled=valid&&name.Text.Trim().Length>0;
 string dest=valid?Path.Combine(folder,n+".ai"):"";
 bool exists=valid&&File.Exists(dest);
 button.Content=exists?"Save symbol":"Create library and save";
 hint.Text=valid?(exists?"Add to existing library":"Create new Illustrator library")+"\n"+dest:"Enter a library name without an extension. My Signs is reserved for older files.";
 };
 var row=new StackPanel{Orientation=Orientation.Horizontal,HorizontalAlignment=HorizontalAlignment.Right,Margin=new Thickness(0,18,0,0)};
 row.Children.Add(new Button{Content="Cancel",IsCancel=true});row.Children.Add(button);panel.Children.Add(row);
 name.TextChanged+=(s,e)=>update();pick.AddHandler(System.Windows.Controls.Primitives.TextBoxBase.TextChangedEvent,new TextChangedEventHandler((s,e)=>dialog.Dispatcher.BeginInvoke(update)),true);
 button.Click+=(s,e)=>{update();if(button.IsEnabled)dialog.DialogResult=true;};
 dialog.Loaded+=(s,e)=>{update();name.Focus();};update();
 if(dialog.ShowDialog()!=true)return null;
 return new[]{name.Text.Trim(),pick.Text.Trim()};
 }
 async Task<string> SymbolCall(string body){
 var pending=Execute(body);
 if(await Task.WhenAny(pending,Task.Delay(6000))!=pending){
 Say("Count","Waiting for Illustrator. Check for an open dialog.");
 Say("Feedback","Check Illustrator for an open dialog. The transfer is still running.");
 }
 return await pending;
 }
 async void AddSymbol(Asset artwork){
 if(sending){MessageBox.Show(w,"Wait for the current Illustrator transfer to finish.","DeSignForge");return;}
 var btn=B(artwork==null?"AddSymbol":"ArtSymbol");var original=btn.Content;
 sending=true;btn.IsEnabled=false;btn.Content="Checking selection...";
 string saved=null;
 try{
 string path=Path.Combine(root,"Save Symbol.jsx");
 if(!File.Exists(path))throw new Exception("Missing Save Symbol.jsx. Run setup again.");
 if(Process.GetProcessesByName("Illustrator").Length==0)throw new Exception("Start Illustrator first. When saving a selection, select one object or group.");
 string code=File.ReadAllText(path);
 string fileArg=artwork==null?"null":Encoded(artwork.p);
 string check=await SymbolCall(SymbolScript(code,"{check:true,art:"+fileArg+"}"));
 if(!check.StartsWith("READY|"))throw new Exception(string.IsNullOrWhiteSpace(check)?"Illustrator did not respond. Close any open Illustrator dialogs and try again.":check);
 string folder=check.Substring(6);
 var request=SymbolDialog(folder,artwork);if(request==null)return;
 string dest=Path.Combine(folder,request[1]+".ai");
 btn.Content="Saving symbol...";
 string result=await SymbolCall(SymbolScript(code,"{art:"+fileArg+",name:"+Encoded(request[0])+",library:"+Encoded(request[1])+",folder:"+Encoded(folder)+"}"));
 if(result=="Cancelled")return;
 if(!result.StartsWith("Saved ")||!File.Exists(dest))throw new Exception(string.IsNullOrWhiteSpace(result)?"No save confirmation from Illustrator. Check the library before retrying.":result);
 saved=dest;
 save("lastSymbolLibrary",new[]{request[1]});
 btn.Content="Updating previews...";
 category=4;Input("Query").Clear();
 var target=new Asset{p=dest,title=request[1],kind="Symbols",ext=".ai"};
 string indexResult=await IndexNow(target);
 if(!indexResult.StartsWith("Indexed "))throw new Exception(indexResult);
 var match=all.FirstOrDefault(a=>a.kind=="Symbols"&&a.sheet!=null&&string.Equals(a.p,dest,StringComparison.OrdinalIgnoreCase)&&a.title==request[0]);
 if(match==null)throw new Exception("The new symbol is missing from the refreshed index.");
 UI<ComboBox>("Family").SelectedItem=match.family;
 int pos=all.Where(a=>a.kind=="Symbols"&&a.family==match.family).ToList().IndexOf(match);
 Draw(Math.Max(0,pos)/24);Select(match);
 MessageBox.Show(w,"Saved "+request[0]+" to "+request[1]+".\n\n"+dest+"\n\nReopen the library in Illustrator if it was already loaded.","DeSignForge");
 }catch(Exception ex){MessageBox.Show(w,(saved==null?"":"Saved to "+saved+". Preview refresh failed. Do not save twice.\n")+ex.Message,"DeSignForge");}
 finally{btn.Content=original;btn.IsEnabled=true;sending=false;if(category==4)PackState(lastCount);}
 }
 async void RunProofPress(){
  if(sending){Say("Feedback","Wait for the current transfer.");return;}
  sending=true;B("ProofPress").IsEnabled=B("Action").IsEnabled=false;
  try{
   string path=Path.Combine(root,"ProofPress","Illustrator","ProofPress.jsx");
   if(!File.Exists(path))throw new Exception("Keep the ProofPress folder next to DeSignForge.exe.");
   if(Process.GetProcessesByName("Illustrator").Length==0)throw new Exception("Open your artwork in Illustrator 2026.");
   Say("Feedback","Review your proof in Illustrator.");
   await Execute("$.evalFile(File(decodeURIComponent('"+Uri.EscapeDataString(path).Replace("'","%27")+"'))); 'OK';");
   Say("Feedback","ProofPress closed.");
  }catch(Exception ex){MessageBox.Show(w,ex.Message,"DeSignForge");}
  finally{B("ProofPress").IsEnabled=B("Action").IsEnabled=true;sending=false;}
 }
 static string RunIllustrator(string body,bool startIfClosed){
 object ai=null;
 try{
 try{ai=Marshal.GetActiveObject("Illustrator.Application.30");}
 catch{if(!startIfClosed&&Process.GetProcessesByName("Illustrator").Length==0)throw new Exception("Open Illustrator 2026 first.");ai=Activator.CreateInstance(Type.GetTypeFromProgID("Illustrator.Application.30",true));}
 object result=ai.GetType().InvokeMember("DoJavaScript",BindingFlags.InvokeMethod|BindingFlags.OptionalParamBinding,null,ai,new object[]{body,Type.Missing,Type.Missing});
 return Convert.ToString(result);
 }finally{if(ai!=null&&Marshal.IsComObject(ai))Marshal.ReleaseComObject(ai);}
 }
 static Task<string> Execute(string code,bool startIfClosed=false){
 var ts=new TaskCompletionSource<string>();
 var worker=new Thread(()=>{try{ts.SetResult(RunIllustrator(code,startIfClosed));}catch(Exception ex){ts.SetException(ex.GetBaseException());}});
 worker.SetApartmentState(ApartmentState.STA);worker.IsBackground=true;worker.Start();return ts.Task;
 }
 async void SendPreset(Asset a){
 if(sending){Say("Feedback","Wait for the current transfer.");return;}
 sending=true;B("Action").IsEnabled=false;
 try{
 if(Process.GetProcessesByName("Illustrator").Length==0){Say("Feedback","Open Illustrator 2026 and a document first.");return;}
 save("preset5",new[]{a.kind,a.title,a.p,a.slot.ToString()});
 Say("Feedback","Sending "+a.title+"…");
 string code;
 using(var sr=new StreamReader(typeof(Library).Assembly.GetManifestResourceStream("Transfer.jsx"))){sr.ReadLine();code=sr.ReadToEnd();}
 code=code.Replace("if(result.indexOf(\"OK \")!==0)alert(result,\"DeSignForge\");","");
 string result=await Execute(code);
 Say("Feedback",string.IsNullOrWhiteSpace(result)?"Check Illustrator for the result.":result);
 }catch(IOException){Say("Feedback","Could not save the preset request.");}catch(UnauthorizedAccessException){Say("Feedback","Cannot write to Documents.");}catch(Exception ex){Say("Feedback","Check Illustrator before retrying. Use Apply Preset.jsx if needed.");B("Action").ToolTip=ex.Message;}
 finally{B("Action").IsEnabled=true;sending=false;}
 }
}

