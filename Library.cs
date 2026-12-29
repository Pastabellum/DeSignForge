using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Markup;
using Microsoft.Win32;
using Path=System.IO.Path;
partial class Library {
 string root=AppDomain.CurrentDomain.BaseDirectory, home=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments),"SignForge");
 string[] groups={"All elements","Favorites","Textures","Brushes","Symbols","Graphic Styles","Templates","Artwork Library","Mockups"};
 string[] raster={".jpg",".jpeg",".tif",".tiff",".png",".bmp",".gif",".psd"};
 List<string> folders=new List<string>(),stars=new List<string>();
 Dictionary<string,string> tags=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
 class Asset {public string p,title,kind,keys,ext,sheet,family,preview; public int slot; public string ID{get{return sheet==null?p:kind=="Symbols"?p+"|symbol|"+title:p+"|"+slot;}}}
 List<Asset> all=new List<Asset>(); Asset chosen; int category=0,page=0,revision=0,skipped=0;bool testing;int lastCount;
 Window w;
 T UI<T>(string n)where T:class{return w.FindName(n) as T;}
 Button B(string n){return UI<Button>(n);}
 TextBox Input(string n){return UI<TextBox>(n);}
 void Say(string n,string s){UI<TextBlock>(n).Text=s;}
 string data(string n){return Path.Combine(home,n+".txt");}
 string[] read(string n){return File.Exists(data(n))?File.ReadAllLines(data(n)):new string[0];}
 void save(string n,IEnumerable<string> lines){Directory.CreateDirectory(home);File.WriteAllLines(data(n),lines,new UTF8Encoding(false));}
 void Safe(Action fn){try{fn();}catch(Exception e){MessageBox.Show(w,e.Message,"DeSignForge");}}
 void On(string name,Action fn){B(name).Click+=(s,e)=>Safe(fn);}
 static readonly Dictionary<string,Brush> colors=new Dictionary<string,Brush>();
 static Brush Paint(string s){Brush b;if(!colors.TryGetValue(s,out b)){b=(Brush)new BrushConverter().ConvertFromString(s);b.Freeze();colors.Add(s,b);}return b;}
 static readonly Dictionary<string,string> hints=new Dictionary<string,string>{{"grime|grunge|chalk|ink","distressed worn splatter rough vintage weathered texture"},{"arrow","directional wayfinding traffic sign pointer"},{"banners|seals|ribbons|regal|florid|floral|curl|scroll|decorative","western rodeo badge flourish ornament lettering"},{"border|frames|divider","frame line pinstripe outline separator"},{"neon|type effects|3d effects","lettering text dimensional headline"},{"nature|flowers","plant landscape organic botanical"},{"pattern|dashed|geometric","repeat trim stripe"},{"brushed|gold|silver","metal metallic lettering"},{"vellum","paper antique parchment"},{"maps|communication|web icons","pictogram icons signage"}};
 string Hint(string title){return string.Join(" ",hints.Where(h=>Regex.IsMatch(title,h.Key,RegexOptions.IgnoreCase)).Select(h=>h.Value));
 }
 IEnumerable<string> SymbolFolders(){
 if(testing)yield break;
 foreach(string dir in read("illustratorSymbols-30").Concat(new[]{Path.Combine(home,"My Library","Symbols")})){
 if(!string.IsNullOrWhiteSpace(dir)&&Directory.Exists(dir)&&string.Equals(new DirectoryInfo(dir).Name,"Symbols",StringComparison.OrdinalIgnoreCase))yield return "Symbols\t"+dir;}
 // Only recover legacy exports with their matching symbol metadata.
 foreach(var dir in read("shelf7"))if(!string.IsNullOrWhiteSpace(dir)&&Directory.Exists(dir))yield return "LegacyShelf\t"+dir;
 }
 bool InView(Asset a){
 if(category==0)return a.kind!="Templates"&&a.kind!="Mockups";
 if(category==1)return Star(a);
 return a.kind==groups[category];
 }
 void SwitchView(int next){
 category=next;setting=true;UI<ComboBox>("Family").SelectedIndex=0;setting=false;
 Input("Query").Clear();Families();
 if(next==4){UI<ComboBox>("Family").SelectedItem=Mine;}
 Draw(0);
 }
 IEnumerable<string> Presets(){
 string exe=null;
 try{var c=Registry.GetValue(@"HKEY_CLASSES_ROOT\Illustrator.Application.30\CLSID","",null);
 exe=Registry.GetValue(@"HKEY_CLASSES_ROOT\CLSID\"+c+@"\LocalServer32","",null) as string;}catch{}
 if(exe!=null&&exe.ToLowerInvariant().Contains(".exe")){
 var baseDir=new FileInfo(exe.Substring(0,exe.ToLowerInvariant().IndexOf(".exe")+4).Trim('"')).Directory.Parent.Parent.Parent;
 yield return Path.Combine(baseDir.FullName,"Presets");}
 yield return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),"Adobe","Adobe Illustrator 30 Settings");
 }
 List<Asset> Scan(string[] list,out int missed){
 missed=0;var result=new List<Asset>();var seen=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
 foreach(string entry in list){
 var fields=entry.Split('\t');string kind=fields[0]=="Artwork"?"Artwork Library":fields[0],dir=fields[1];
 if(!Directory.Exists(dir)){if(kind!="Preset")missed++;continue;}
 if(kind=="LegacyShelf"){
 try{foreach(var file in Directory.GetFiles(dir,"*.ai")){
 if(IndexRows(file+".dsf7","Symbols",new FileInfo(file).Length)==null)continue;
 string label=Path.GetFileNameWithoutExtension(file);
 result.Add(new Asset{p=file,title=label,kind="Symbols",ext=".ai",keys=label+" Symbols"});}}
 catch{missed++;}continue;}
 var stack=new Stack<string>();stack.Push(dir);
 while(stack.Count>0){
 var path=stack.Pop();if(!seen.Add(kind+"\t"+path))continue;
 try{
 foreach(var sub in Directory.GetDirectories(path))if(!sub.EndsWith(".dsf7",StringComparison.OrdinalIgnoreCase)&&(File.GetAttributes(sub)&FileAttributes.ReparsePoint)==0)stack.Push(sub);
 string family=groups.Skip(3).Take(4).FirstOrDefault(g=>path.Split('\\').Contains(g,StringComparer.OrdinalIgnoreCase));
 if(kind=="Preset"&&family==null)continue;
 foreach(string p in Directory.GetFiles(path)){
 string ext=Path.GetExtension(p).ToLowerInvariant();bool photo=raster.Contains(ext);
 if(!photo&&!new[]{".ai",".ait",".pdf",".eps",".svg"}.Contains(ext))continue;
 if(kind=="Textures"&&!photo||kind=="Symbols"&&ext!=".ai")continue;
 string cat=kind=="Artwork Library"?"Artwork Library":kind=="Mockups"||kind=="Auto"&&path.Split('\\').Contains("Mockups",StringComparer.OrdinalIgnoreCase)?"Mockups":photo?"Textures":ext==".ait"||kind=="Templates"?"Templates":ext==".ai"?(kind=="Preset"||kind=="Auto"?family??"Artwork Library":kind):"Artwork Library";
 string title=Path.GetFileNameWithoutExtension(p);
 if(cat!="Symbols")title=title.Replace('_',' ');


 var rel=path.Substring(dir.Length).TrimStart(Path.DirectorySeparatorChar);
 string location=Path.GetFileName(dir)+(rel.Length==0?"":" / "+rel.Replace("\\"," / "));
 result.Add(new Asset{p=p,title=title,kind=cat,ext=ext,family=cat=="Textures"||cat=="Artwork Library"?location:null,keys=title+" "+cat+" "+location+" "+Hint(title)});
 }}catch{missed++;}
 }}
 if(!testing)foreach(var linked in read("linkedPacks").Distinct(StringComparer.OrdinalIgnoreCase).Reverse()){
 if(!File.Exists(linked)||!linked.EndsWith(".ai",StringComparison.OrdinalIgnoreCase)){missed++;continue;}
 string title=Path.GetFileNameWithoutExtension(linked);
 result.Insert(0,new Asset{p=linked,title=title,kind="Symbols",ext=".ai",keys=title+" Symbols"});}
 result.RemoveAll(x=>string.Equals(Path.GetFileName(x.p),"My Signs.ai",StringComparison.OrdinalIgnoreCase));
 result=result.GroupBy(x=>x.p,StringComparer.OrdinalIgnoreCase).Select(g=>g.First()).ToList();
 var psds=new HashSet<string>(result.Where(a=>a.kind=="Mockups"&&a.ext==".psd").Select(a=>Path.ChangeExtension(a.p,null)),StringComparer.OrdinalIgnoreCase);
 result.RemoveAll(a=>a.kind=="Mockups"&&new[]{".jpg",".jpeg",".png"}.Contains(a.ext)&&psds.Contains(Path.ChangeExtension(a.p,null)));
 string local=testing?null:PreferredFolder();
 var labels=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
 foreach(var a in result.Where(x=>x.kind=="Symbols").OrderByDescending(x=>string.Equals(Path.GetDirectoryName(x.p),local,StringComparison.OrdinalIgnoreCase)).ThenBy(x=>x.p)){
 string stem=a.title;
 if(string.Equals(stem,Mine,StringComparison.OrdinalIgnoreCase))
 stem=string.Equals(Path.GetDirectoryName(a.p),local,StringComparison.OrdinalIgnoreCase)||a.p.IndexOf("Adobe Illustrator 30 Settings",StringComparison.OrdinalIgnoreCase)>=0?Mine:Mine+" (external)";
 if(string.Equals(stem,"All indexed symbols",StringComparison.OrdinalIgnoreCase))stem+=" (pack)";
 string label=stem;int suffix=1;
 while(!labels.Add(label))label=stem+" ("+(++suffix)+")";
 a.title=label;
 }
 return Expand(result).OrderBy(a=>Array.IndexOf(groups,a.kind)).ThenBy(a=>a.family).ThenBy(a=>a.slot).ThenBy(a=>a.title).ToList();
 }
 async Task Reload(){
 B("Rescan").IsEnabled=B("Sources").IsEnabled=false;
 Say("Count","Scanning folders…");
 var list=new[]{"Auto\t"+Path.Combine(root,"Starter")}.Concat(SymbolFolders()).Concat(folders.OrderBy(x=>x.StartsWith("Auto\t")?1:0).ThenByDescending(x=>x.Length)).Concat(Presets().Select(d=>"Preset\t"+d)).ToArray();
 int m=0;all=await Task.Run(()=>{var assets=Scan(list,out m);if(!testing)WriteInventory(assets);return assets;});skipped=m;
 if(!testing){
 bool starChange=false,tagChange=false;
 foreach(var a in all.Where(x=>x.kind=="Symbols"&&x.sheet!=null)){
 var prior=a.p+"|"+a.slot;
 if(stars.RemoveAll(k=>string.Equals(k,prior,StringComparison.OrdinalIgnoreCase))>0){stars.Add(a.ID);starChange=true;}
 if(tags.ContainsKey(prior)){if(!tags.ContainsKey(a.ID))tags[a.ID]=tags[prior];tags.Remove(prior);tagChange=true;}
 }
 if(starChange)save("stars",stars);
 if(tagChange)save("tags2",tags.Select(x=>x.Key+"\t"+x.Value));
 }
 cache.Clear();order.Clear();Families();
 B("Rescan").IsEnabled=B("Sources").IsEnabled=true;Draw(0);
 }
 string Tag(Asset a){string t;return tags.TryGetValue(a.ID,out t)?t:"";}
 bool Star(Asset a){return stars.Contains(a.ID,StringComparer.OrdinalIgnoreCase);}
 HashSet<string> approx=new HashSet<string>();
 IEnumerable<Asset> Expand(List<Asset> assets){
 string dir=Path.Combine(root,"Catalog");
 var lookup=File.ReadAllLines(Path.Combine(dir,"map.tsv")).Select(s=>s.Split('\t')).ToLookup(x=>x[1],StringComparer.OrdinalIgnoreCase);
 approx=new HashSet<string>(File.ReadAllLines(Path.Combine(dir,"approx.txt")));
 foreach(var a in assets){
 if(!Native(a)){yield return a;continue;}
 var info=new FileInfo(a.p);if(!info.Exists)continue;
 var row=lookup[Path.GetFileName(a.p)].FirstOrDefault(x=>x[2]==info.Length.ToString()&&(a.kind=="Symbols"?Regex.IsMatch(x[0],"^a([1-9]|1[0-9]|2[0-8])$"):a.kind=="Brushes"?x[0].StartsWith("b"):Regex.IsMatch(x[0],"^a(29|3[0-9]|40)$")));
 if(a.kind=="Symbols"&&(File.Exists(Path.Combine(IndexDir(a),"items.txt"))||a.p.IndexOf(@"\Presets\",StringComparison.OrdinalIgnoreCase)<0))row=null;
 if(row==null){
 string dir7=IndexDir(a),side=a.p+".dsf7";
 if(a.kind!="Symbols"&&!File.Exists(Path.Combine(dir7,"items.txt"))&&File.Exists(Path.Combine(side,"items.txt")))dir7=side;
 string[] custom=IndexRows(dir7,a.kind=="Symbols"?"VerifiedSymbols2":a.kind,info.Length);
 if(custom!=null){
 for(int k=1;k<custom.Length;k++){
 var name=custom[k];if(name=="")continue;
 yield return new Asset{title=name,sheet="custom",preview=Path.Combine(dir7,(k-1)+".png"),slot=k-1,kind=a.kind,p=a.p,ext=a.ext,family=a.title,keys=a.keys+" "+name+" "+Hint(name)};
 }continue;}
 }
 if(row==null){if(a.kind=="Symbols")a.family=a.title;yield return a;continue;}
 int i=0;foreach(var nm in File.ReadAllLines(Path.Combine(dir,row[0]+".txt"))){
 yield return new Asset{title=nm,sheet=row[0],slot=i++,kind=a.kind,p=a.p,ext=a.ext,family=a.title,keys=a.keys+" "+nm+" "+Hint(nm)};
 }}}
 bool setting;
 // A pack is a source. Only its indexed entries belong in the card grid.
 const string Mine="My Symbols";
 bool IsPack(Asset a){return a.kind=="Symbols"&&a.sheet==null;}
 IEnumerable<Asset> Packs(){return all.Where(a=>a.kind=="Symbols").GroupBy(a=>a.p,StringComparer.OrdinalIgnoreCase).Select(g=>g.First());}
 string FilterName(){var c=UI<ComboBox>("Family");return c.SelectedIndex>0?c.SelectedItem as string:null;}
 Asset ActivePack(){
 string name=FilterName();
 return category==4&&name!=null?Packs().FirstOrDefault(a=>a.family==name):null;
 }
 string PreferredFolder(){
 string dir=read("illustratorSymbols-30").FirstOrDefault();
 return !string.IsNullOrEmpty(dir)&&Directory.Exists(dir)&&string.Equals(new DirectoryInfo(dir).Name,"Symbols",StringComparison.OrdinalIgnoreCase)?dir:null;
 }
 bool LocalPack(Asset a){
 return a!=null&&string.Equals(Path.GetDirectoryName(a.p),PreferredFolder(),StringComparison.OrdinalIgnoreCase);
 }
 void Families(){
 var f=UI<ComboBox>("Family");setting=true;
 string before=f.SelectedItem as string;
 var names=all.Where(a=>a.family!=null&&InView(a)).Select(a=>a.family).Distinct().OrderBy(x=>x).ToList();
 if(category==4){
 names.Remove(Mine);names.Insert(0,Mine);
 }
 names.Insert(0,category==4?"All indexed symbols":category==2||category==7?"All folders":"All libraries");
 f.ItemsSource=names;f.SelectedIndex=Math.Max(0,names.IndexOf(before));f.Visibility=names.Count>1?Visibility.Visible:Visibility.Collapsed;
 setting=false;
 }
 void PackState(){
 bool symbols=category==4;
 UI<StackPanel>("PackTools").Visibility=symbols?Visibility.Visible:Visibility.Collapsed;
 if(!symbols)return;
 var a=ActivePack();string family=FilterName();
 B("PackReport").IsEnabled=a!=null&&File.Exists(Path.Combine(IndexDir(a),"report.txt"));
 B("SyncPack").IsEnabled=B("ExportPack").IsEnabled=a!=null;
 B("LocalCopy").Visibility=a!=null&&!LocalPack(a)?Visibility.Visible:Visibility.Collapsed;
 B("Disconnect").Visibility=a!=null&&read("linkedPacks").Contains(a.p,StringComparer.OrdinalIgnoreCase)?Visibility.Visible:Visibility.Collapsed;
 string msg=family==null?"Select a pack to refresh or share it.":a==null?"":Path.GetFileName(a.p);
 Say("PackStatus",msg);UI<TextBlock>("PackStatus").ToolTip=a==null?null:a.p;
 }
 string EmptyHint(){
 if(Input("Query").Text.Trim().Length>0)return "Clear the search or try a different library.";
 if(category==1)return "Select an asset and click Favorite to keep it here.";
 var a=ActivePack();
 if(category==4){
 if(a==null)return FilterName()==Mine?"Select a group in Illustrator, then choose Save Selection as Symbol.":"Choose a pack above to load its symbols, or create your first pack.";
 return File.Exists(Path.Combine(IndexDir(a),"items.txt"))?"No verified symbols. View the pack report or save a selection to this pack.":"Open Illustrator and use Refresh pack to load the individual symbols.";
 }
 return category==2?"Add a texture folder to browse images by folder.":category==7?"Add an artwork folder to browse customer logos and brand files.":"Choose Manage folders to add files, or select a different library.";
 }
 void ChoosePack(string path){
 category=4;Input("Query").Clear();Families();
 var hit=Packs().FirstOrDefault(x=>string.Equals(x.p,path,StringComparison.OrdinalIgnoreCase));
 setting=true;UI<ComboBox>("Family").SelectedItem=hit==null?Mine:hit.family;setting=false;Draw(0);
 }
 async void FilterChanged(){
 if(setting)return;
 try{
 if(category==4)Input("Query").Clear();
 Draw(0);
 var a=ActivePack();
 if(a!=null&&IsPack(a)&&!File.Exists(Path.Combine(IndexDir(a),"report.txt")))await LoadPack(a);
 }catch(Exception ex){Say("PackStatus",ex.Message);}
 }
 async Task LoadPack(Asset a){
 if(a==null||sending)return;
 string path=a.p;
 Say("PackStatus","Loading "+Path.GetFileName(path)+" in Illustrator...");
 UI<ComboBox>("Family").IsEnabled=false;
 try{
 string result=await IndexNow(new Asset{kind="Symbols",p=path,title=a.family,ext=".ai"});
 ChoosePack(path);Say("PackStatus",result);
 }finally{UI<ComboBox>("Family").IsEnabled=true;}
 }
 async void RefreshPack(){try{await LoadPack(ActivePack());}catch(Exception ex){Say("PackStatus",ex.Message);}}
 async void ConnectPack(){
 if(sending)return;
 try{
 var dlg=new Microsoft.Win32.OpenFileDialog{Title="Connect an Illustrator symbol pack",Filter="Illustrator library (*.ai)|*.ai",CheckFileExists=true};
 if(dlg.ShowDialog(w)!=true)return;
 string path=dlg.FileName;
 if(string.Equals(Path.GetFileName(path),"My Signs.ai",StringComparison.OrdinalIgnoreCase))throw new Exception("This retired library is hidden. Use a separate named copy to browse it.");
 save("linkedPacks",read("linkedPacks").Concat(new[]{path}).Distinct(StringComparer.OrdinalIgnoreCase));
 await Reload();ChoosePack(path);
 var a=ActivePack();if(a!=null&&IsPack(a))await LoadPack(a);
 }catch(Exception ex){MessageBox.Show(w,ex.Message,"Connect pack");}
 }
 void DisconnectPack(){
 var a=ActivePack();if(a==null)return;
 save("linkedPacks",read("linkedPacks").Where(p=>!string.Equals(p,a.p,StringComparison.OrdinalIgnoreCase)));
 UI<ComboBox>("Family").SelectedIndex=0;Refresh();
 }
 async void CopyToLocal(){
 var pack=ActivePack();if(pack==null||sending)return;
 try{
 var name=AskName("Make local copy","Choose a name for your editable copy. The connected file stays unchanged.",Path.GetFileNameWithoutExtension(pack.p));
 if(name==null)return;
 if(name.Length>65||name.IndexOfAny(Path.GetInvalidFileNameChars())>=0||name.Contains("%")||name.EndsWith(".")||name.EndsWith(".ai",StringComparison.OrdinalIgnoreCase)||Regex.IsMatch(name,@"^(my signs|con|prn|nul|aux|com[1-9]|lpt[1-9])(\.|$)",RegexOptions.IgnoreCase))throw new Exception("Choose a valid pack name without .ai.");
 sending=true;
 var check=await Execute(SymbolScript(File.ReadAllText(Path.Combine(root,"Save Symbol.jsx")),"{folderOnly:true}"));
 if(!check.StartsWith("READY|"))throw new Exception(check);
 var path=Path.Combine(check.Substring(6),name+".ai");
 if(File.Exists(path))throw new Exception("That pack already exists. Choose a different name.");
 File.Copy(pack.p,path,false);save("lastSymbolLibrary",new[]{name});
 await Reload();ChoosePack(path);sending=false;
 await LoadPack(ActivePack());
 }catch(Exception ex){MessageBox.Show(w,ex.Message,"Copy pack");}
 finally{sending=false;}
 }
 void ExportPack(){
 var a=ActivePack();if(a==null||sending)return;
 var dlg=new Microsoft.Win32.SaveFileDialog{Title="Share a copy of this pack",Filter="Illustrator library (*.ai)|*.ai",DefaultExt=".ai",FileName=Path.GetFileName(a.p)};
 if(dlg.ShowDialog(w)!=true)return;
 if(File.Exists(dlg.FileName))throw new Exception("Choose a new name so the existing library stays intact.");
 File.Copy(a.p,dlg.FileName,false);
 Say("PackStatus","Pack copied. Teammates can use Connect pack to browse it.");
 }
 string AskName(string title,string caption,string initial){
 var d=new Window{Owner=w,Title=title,Width=425,SizeToContent=SizeToContent.Height,WindowStartupLocation=WindowStartupLocation.CenterOwner,ResizeMode=ResizeMode.NoResize};
 var box=new StackPanel{Margin=new Thickness(22)};d.Content=box;
 box.Children.Add(new TextBlock{Text=caption,TextWrapping=TextWrapping.Wrap});
 var field=new TextBox{Text=initial,MaxLength=65,Margin=new Thickness(0,12,0,16)};box.Children.Add(field);
 var row=new StackPanel{Orientation=Orientation.Horizontal,HorizontalAlignment=HorizontalAlignment.Right};box.Children.Add(row);
 row.Children.Add(new Button{Content="Cancel",IsCancel=true});
 var ok=Primary(new Button{Content=title,IsDefault=true,Margin=new Thickness(8,0,0,0)});row.Children.Add(ok);
 ok.Click+=(sender,ev)=>{if(field.Text.Trim().Length!=0)d.DialogResult=true;};
 d.Loaded+=(sender,ev)=>{field.Focus();field.SelectAll();};
 return d.ShowDialog()==true?field.Text.Trim():null;
 }
 async void NewPack(){
 if(sending)return;
 try{
 var name=AskName("Create pack","Name your Illustrator library. Try a client name, Production Proofing or Hardware. Leave off the .ai extension.","");
 if(name==null)return;
 sending=true;Say("PackStatus","Creating "+name+" in Illustrator...");
 string result=await SymbolCall(SymbolScript(File.ReadAllText(Path.Combine(root,"Save Symbol.jsx")),"{create:true,library:"+Encoded(name)+"}"));
 if(!result.StartsWith("CREATED|"))throw new Exception(result);
 string path=result.Substring(8);
 save("lastSymbolLibrary",new[]{name});
 await Reload();ChoosePack(path);
 Say("PackStatus","Created "+name+". Select artwork in Illustrator and choose Save Selection as Symbol.");
 }catch(Exception ex){MessageBox.Show(w,ex.Message,"New pack");}
 finally{sending=false;PackState();}
 }
 async void PlaceArt(bool embed){
 if(sending||chosen==null)return;
 var a=chosen;sending=true;
 try{
 if(!File.Exists(a.p))throw new IOException("Reconnect the artwork folder first.");
 Say("Feedback","Placing "+a.title+"...");
 string js=File.ReadAllText(Path.Combine(root,"Place Artwork.jsx"));
 string result=await Execute(js.Replace("/*ART_REQUEST*/null","{file:"+Encoded(a.p)+",embed:"+(embed?"true":"false")+"}"));
 if(!result.StartsWith("OK "))throw new Exception(result);
 Say("Feedback",result.Substring(3));
 }catch(Exception ex){MessageBox.Show(w,ex.Message,"Place artwork");}
 finally{sending=false;}
 }
 // The offset table permits one small PNG read per visible card.
 BitmapSource Tile(Asset a){
 using(var r=new BinaryReader(File.OpenRead(Path.Combine(root,"Catalog",a.sheet+".tiles")))){
 r.BaseStream.Position=4*a.slot; r.BaseStream.Position=r.ReadInt32();
 int length=r.ReadInt32();if(length<=0||length>256000)return null;
 using(var bytes=new MemoryStream(r.ReadBytes(length))){
 var im=new BitmapImage();im.BeginInit();im.CacheOption=BitmapCacheOption.OnLoad;
 im.StreamSource=bytes;im.EndInit();im.Freeze();return im;}}}
 async void Refresh(){try{await Reload();if(category==4)FilterChanged();}catch(Exception ex){MessageBox.Show(w,ex.Message);B("Rescan").IsEnabled=B("Sources").IsEnabled=true;}}
 BitmapSource Thumb(Asset a){
 try{bool native=Native(a);if(a.preview!=null){using(var file=File.OpenRead(a.preview)){var bmp=new BitmapImage();bmp.BeginInit();bmp.CacheOption=BitmapCacheOption.OnLoad;bmp.StreamSource=file;bmp.EndInit();bmp.Freeze();return bmp;}}if(a.sheet!=null)return Tile(a);if(native)return null;string filePath=a.p;if(a.kind=="Mockups"&&!new[]{".jpg",".jpeg",".png"}.Contains(a.ext))filePath=new[]{".jpg",".png",".jpeg"}.Select(ext=>Path.ChangeExtension(a.p,ext)).FirstOrDefault(File.Exists)??a.p;using(var f=new FileStream(filePath,FileMode.Open,FileAccess.Read,FileShare.ReadWrite)){
 Stream stream=f;
 if(!native&&!raster.Contains(a.ext)&&a.kind!="Textures"&&!(a.kind=="Mockups"&&raster.Contains(Path.GetExtension(filePath).ToLowerInvariant()))){
 if(a.kind!="Artwork Library"&&a.kind!="Templates"&&a.kind!="Mockups")return null;
 byte[] bytes=new byte[Math.Min(f.Length,512000)];int count=f.Read(bytes,0,bytes.Length);
 var match=Regex.Match(Encoding.ASCII.GetString(bytes,0,count),@"<xmpGImg:image>(.*?)</xmpGImg:image>",RegexOptions.Singleline);
 if(!match.Success)return null;
 stream=new MemoryStream(Convert.FromBase64String(Regex.Replace(match.Groups[1].Value,@"&#x[adAD];","")));
 }
 var im=new BitmapImage();im.BeginInit();im.CacheOption=BitmapCacheOption.OnLoad;im.DecodePixelWidth=280;im.StreamSource=stream;im.EndInit();im.Freeze();return im;}}catch{return null;}
 }
 static string AssetLabel(Asset asset){
    if(asset.kind=="Graphic Styles")return "Style";
    if(asset.kind=="Brushes")return "Brush";
    if(asset.kind=="Symbols")return "Symbol";
    string type=asset.ext.Trim('.').ToUpperInvariant();
    return type.Length==0?asset.kind:type;
 }
 readonly Dictionary<Asset,BitmapSource> visiblePreviews=new Dictionary<Asset,BitmapSource>();
 void Preview(Asset asset){
    BitmapSource image=null;
    if(asset!=null)visiblePreviews.TryGetValue(asset,out image);
    UI<Image>("LargeAsset").Source=image;
    UI<Border>("Preview").Visibility=image==null?Visibility.Collapsed:Visibility.Visible;
 }
 void Draw(int n){
 queryTimer.Stop();revision++;visiblePreviews.Clear();
 var q=Input("Query").Text.Split(new[]{' '},StringSplitOptions.RemoveEmptyEntries);
 var filter=UI<ComboBox>("Family");var family=filter.SelectedIndex<=0?null:filter.SelectedItem as string;var found=all.Where(a=>!IsPack(a)&&(family==null||a.family==family)&&InView(a)&&Matches(a,q)).ToList();
 var panel=UI<WrapPanel>("Cards");panel.Children.Clear();UI<ScrollViewer>("Scroll").ScrollToTop();
 int pages=Math.Max(1,(found.Count+23)/24);page=Math.Min(pages-1,Math.Max(n,0));
 PackState();
 lastCount=found.Count;
 Say("Heading",groups[category]);
 Say("Count",found.Count.ToString("N0")+(found.Count==1?" item":" items")+(skipped==0?"":"   ·   "+skipped+" unavailable"));
 Say("Page",(page+1)+" of "+pages);
 UI<StackPanel>("Pager").Visibility=pages>1?Visibility.Visible:Visibility.Collapsed;
 B("Prev").IsEnabled=page>0;B("Next").IsEnabled=page+1<pages;
 foreach(Button b in UI<StackPanel>("Nav").Children)
    b.SetResourceReference(FrameworkElement.StyleProperty,category==(int)b.Tag?"ActiveNavigation":"NavigationButton");
 var items=found.Skip(page*24).Take(24).ToList();
 var jobs=new List<Action<BitmapSource>>();
 foreach(var a in items){
 var stack=new StackPanel();
 var label=new TextBlock{Text=AssetLabel(a),FontSize=17,FontWeight=FontWeights.SemiBold,
    HorizontalAlignment=HorizontalAlignment.Center,VerticalAlignment=VerticalAlignment.Center};
 label.SetResourceReference(TextBlock.ForegroundProperty,"Muted");
 var face=new Border{Height=100,CornerRadius=new CornerRadius(3),Child=label};
 face.SetResourceReference(Border.BackgroundProperty,"Canvas");
 stack.Children.Add(face);
 jobs.Add(im=>{
    if(im==null)return;
    var image=new Image{Source=im,Stretch=Stretch.Uniform};
    RenderOptions.SetBitmapScalingMode(image,BitmapScalingMode.HighQuality);
    face.Background=Brushes.White;
    face.Child=image;
    visiblePreviews[a]=im;
    if(chosen==a)Preview(a);
 });
 stack.Children.Add(new TextBlock{Text=a.title,FontSize=13,FontWeight=FontWeights.SemiBold,Margin=new Thickness(1,8,1,2),TextWrapping=TextWrapping.NoWrap,TextTrimming=TextTrimming.CharacterEllipsis});
 var caption=new TextBlock{Text=(Star(a)?"★  ":"")+(a.family??a.kind),FontSize=12,Margin=new Thickness(1,0,1,1),TextWrapping=TextWrapping.NoWrap,TextTrimming=TextTrimming.CharacterEllipsis};
 caption.SetResourceReference(TextBlock.ForegroundProperty,"Muted");
 stack.Children.Add(caption);
 var card=new Button{Tag=a,Content=stack,Width=160,ToolTip=a.title+"\n"+a.p};
 System.Windows.Automation.AutomationProperties.SetName(card,a.title+" — "+a.kind);
  if(!Native(a)&&a.kind!="Templates"){
 Point start=new Point();bool pressed=false;
 card.PreviewMouseLeftButtonDown+=(sender,ev)=>{pressed=true;start=ev.GetPosition(w);};
 card.PreviewMouseLeftButtonUp+=(sender,ev)=>pressed=false;
 card.PreviewMouseMove+=(sender,ev)=>{
 if(!pressed||ev.LeftButton!=MouseButtonState.Pressed)return;
 var now=ev.GetPosition(w);
 if(Math.Abs(now.X-start.X)<SystemParameters.MinimumHorizontalDragDistance&&Math.Abs(now.Y-start.Y)<SystemParameters.MinimumVerticalDragDistance)return;
 pressed=false;ev.Handled=true;card.ReleaseMouseCapture();Select(a);
 Safe(()=>{if(!File.Exists(a.p))throw new IOException("Reconnect this folder first.");
 var data=new DataObject(DataFormats.FileDrop,new string[]{a.p});DragDrop.DoDragDrop(card,data,DragDropEffects.Copy|DragDropEffects.Link);});
 };}

 card.Click+=(s,e)=>Select(a);panel.Children.Add(card);
 }
 FitCards();
 UI<StackPanel>("EmptyState").Visibility=items.Count==0?Visibility.Visible:Visibility.Collapsed;
 if(items.Count==0){
    Say("EmptyTitle",q.Length>0?"No matches":category==1?"No favorites yet":"No items here");
    Say("EmptyText",EmptyHint());
 }
 Select(items.Contains(chosen)?chosen:items.FirstOrDefault());
 pending=jobs;Schedule();
 }
 bool Matches(Asset a,string[] words){
 foreach(var word in words)if(a.keys.IndexOf(word,StringComparison.OrdinalIgnoreCase)<0&&Tag(a).IndexOf(word,StringComparison.OrdinalIgnoreCase)<0)return false;
 return true;
 }
 readonly System.Windows.Threading.DispatcherTimer queryTimer=new System.Windows.Threading.DispatcherTimer{Interval=TimeSpan.FromMilliseconds(160)};
 readonly System.Windows.Threading.DispatcherTimer previewTimer=new System.Windows.Threading.DispatcherTimer{Interval=TimeSpan.FromMilliseconds(45)};
 readonly Dictionary<Asset,BitmapSource> cache=new Dictionary<Asset,BitmapSource>();
 readonly Queue<Asset> order=new Queue<Asset>();
 List<Action<BitmapSource>> pending=new List<Action<BitmapSource>>();
 bool loading;
 void Schedule(){previewTimer.Stop();previewTimer.Start();}
 async void LoadVisible(){
 previewTimer.Stop();if(loading)return;
 loading=true;
 try{
 var panel=UI<WrapPanel>("Cards");var scroll=UI<ScrollViewer>("Scroll");
 for(int i=0;i<pending.Count;i++){
 if(previewTimer.IsEnabled||!w.IsVisible||w.WindowState==WindowState.Minimized)return;
 if(pending[i]==null)continue;
 var card=(Button)panel.Children[i];double y=card.TranslatePoint(new Point(),scroll).Y;
 if(y>=scroll.ActualHeight||y+card.ActualHeight<=0)continue;
 var a=(Asset)card.Tag;int id=revision;BitmapSource im;
 if(!cache.TryGetValue(a,out im)){
 im=await Task.Run(()=>Thumb(a));
 if(id!=revision){Schedule();return;}
 if(im!=null&&a.sheet!=null){
 if(order.Count>=32)cache.Remove(order.Dequeue());
 cache[a]=im;order.Enqueue(a);}
 }
 pending[i](im);pending[i]=null;
 }
 }finally{loading=false;}
 }
 bool Native(Asset a){return groups.Skip(3).Take(3).Contains(a.kind);}
 void Select(Asset a){
 chosen=a;
 UI<StackPanel>("Details").Visibility=a==null?Visibility.Collapsed:Visibility.Visible;
 UI<TextBlock>("NoSelection").Visibility=a==null?Visibility.Visible:Visibility.Collapsed;
 if(!sending)Say("Feedback","");
 Preview(a);
 foreach(Button b in UI<WrapPanel>("Cards").Children.OfType<Button>()){
    bool selected=b.Tag==a;
    b.SetResourceReference(FrameworkElement.StyleProperty,selected?"SelectedCard":"AssetCard");
 }
 if(a==null)return;
 Say("Title",a.title);
 Say("Kind",a.kind);
 Say("PathLabel",a.family??Path.GetFileName(Path.GetDirectoryName(a.p)));
 UI<TextBlock>("PathLabel").ToolTip=a.p;
 Input("Tags").Text=Tag(a);
 B("Star").Content=Star(a)?"★  Saved":"☆  Favorite";
 B("Star").ToolTip=Star(a)?"Remove from favorites":"Add to favorites";
 bool art=a.kind=="Artwork Library";
 UI<StackPanel>("ArtTools").Visibility=art?Visibility.Visible:Visibility.Collapsed;
 B("Action").ToolTip=null;
 string action,tip;
 if(art){
    action="Place linked";
    tip="Linked artwork needs the original file. Embed it to keep a copy in the document.";
 }else if(a.kind=="Mockups"){
    action="Open mockup";
    tip="Save a copy before editing. A matching JPG or PNG supplies the PSD preview.";
 }else if(a.sheet!=null){
    action="Send to Illustrator";
    tip=a.kind=="Symbols"?"Places the symbol at the center of your view.":
        a.kind=="Brushes"?"Select a path in Illustrator to apply this brush.":"Select artwork in Illustrator to apply this style.";
 }else if(Native(a)){
    action="Index library";
    tip="Save your work in Illustrator first. Studio opens a temporary copy to index this library.";
 }else if(a.kind=="Textures"){
    action="Send texture";
    tip="Select a shape or live text in Illustrator, then choose Mask latest texture on copy.";
 }else{
    action="Copy file path";
    tip="In Illustrator, choose File → New from Template and paste the path.";
 }
 B("Action").Content=action;
 Say("Tip",tip);
 Say("Msg",a.sheet!=null&&approx.Contains(a.sheet+"|"+a.slot)?"Approximate stroke. Confirm the appearance in Illustrator.":
    (art||a.kind=="Textures")?"You can also drag this file onto an artboard.":"");
 }

 string IndexDir(Asset a){
 var fi=new FileInfo(a.p);
 using(var h=System.Security.Cryptography.SHA256.Create()){
 var key=(a.kind=="Symbols"?"VerifiedSymbols2":a.kind)+"|"+a.p.ToUpperInvariant()+"|"+fi.Length+"|"+fi.LastWriteTimeUtc.Ticks;
 return Path.Combine(home,"Index7",BitConverter.ToString(h.ComputeHash(Encoding.UTF8.GetBytes(key))).Replace("-","").ToLowerInvariant());}}
 string[] IndexRows(string dir,string kind,long size){
 try{var p=Path.Combine(dir,"items.txt");if(!File.Exists(p))return null;
 var r=File.ReadAllLines(p);return r.Length>1&&r[0]==kind+"	"+size?r:null;}catch(IOException){return null;}catch(UnauthorizedAccessException){return null;}}
 void WriteInventory(List<Asset> assets){
 try{save("inventory7",assets.Where(a=>a.preview!=null&&a.kind!="Symbols").Select(a=>string.Join("	",new[]{a.kind,a.title,a.p,a.preview})));}catch(IOException){}catch(UnauthorizedAccessException){}}
 async void BuildIndex(Asset a){
 if(sending)return;
 await IndexNow(a);
 }
 async Task<string> IndexNow(Asset a){
 sending=true;B("Action").IsEnabled=false;
 try{
 if(Process.GetProcessesByName("Illustrator").Length==0){Say("Feedback","Open Illustrator 2026 first.");return "Open Illustrator 2026, then click Refresh pack."; }
 Say("Feedback","Indexing "+a.title+"…");
 var dir=IndexDir(a);save("index-request7",new[]{a.kind,a.p,dir});
 string body;using(var reader=new StreamReader(typeof(Library).Assembly.GetManifestResourceStream("Index.jsx"))){reader.ReadLine();body=reader.ReadToEnd();}
 var result=await Execute(body);
 if(result.StartsWith("Indexed ")){
 Input("Query").Clear();category=Array.IndexOf(groups,a.kind);
 await Reload();
 var indexed=all.FirstOrDefault(x=>x.kind==a.kind&&x.sheet!=null&&string.Equals(x.p,a.p,StringComparison.OrdinalIgnoreCase));
 if(indexed!=null){setting=true;UI<ComboBox>("Family").SelectedItem=indexed.family;setting=false;Draw(0);}}
 Say("Feedback",result);return result;
 }catch(Exception ex){Say("Feedback","Index failed. "+ex.GetBaseException().Message);return "Index failed. "+ex.GetBaseException().Message;}
 finally{sending=false;B("Action").IsEnabled=true;}}
 void Manage(){
 var win=new Window{Owner=w,Title="Library folders — DeSignForge",Width=730,MinWidth=710,Height=435,MinHeight=320,WindowStartupLocation=WindowStartupLocation.CenterOwner};
 var stack=new DockPanel{Margin=new Thickness(20)};win.Content=stack;
 var heading=new TextBlock{Text="Library folders",FontWeight=FontWeights.SemiBold,FontSize=19};
 DockPanel.SetDock(heading,Dock.Top);stack.Children.Add(heading);
 var hint=new TextBlock{Text="Choose a type before adding a folder. Subfolders are included. Forgetting a folder leaves the files on disk.",
    Foreground=ThemeBrush("Muted"),FontSize=13,Margin=new Thickness(0,5,0,14)};
 DockPanel.SetDock(hint,Dock.Top);stack.Children.Add(hint);
 var row=new DockPanel{Margin=new Thickness(0,14,0,0),LastChildFill=false};
 DockPanel.SetDock(row,Dock.Bottom);stack.Children.Add(row);
 var list=new ListBox();foreach(var f in folders)list.Items.Add(f);stack.Children.Add(list);
 var type=new ComboBox{ItemsSource=new[]{"Auto","Artwork Library","Textures","Symbols","Brushes","Graphic Styles","Templates","Mockups"},SelectedIndex=category==7?1:category==2?2:category==4?3:0,Width=160};
 System.Windows.Automation.AutomationProperties.SetName(type,"Folder type");
 row.Children.Add(type);
 var add=new Button{Content="Add folder…",Margin=new Thickness(8,0,0,0)};row.Children.Add(add);
 var change=new Button{Content="Set type",Margin=new Thickness(8,0,0,0),IsEnabled=false,ToolTip="Assign the chosen type to the highlighted folder"};row.Children.Add(change);
 var remove=new Button{Content="Forget folder",Margin=new Thickness(8,0,0,0),IsEnabled=false};row.Children.Add(remove);
 list.SelectionChanged+=(s,e)=>change.IsEnabled=remove.IsEnabled=list.SelectedIndex>=0;
 change.Click+=(s,e)=>{int i=list.SelectedIndex;if(i>=0)list.Items[i]=type.SelectedItem+"\t"+list.Items[i].ToString().Split('\t')[1];};
 var done=Primary(new Button{Content="Save",IsDefault=true,Width=72});DockPanel.SetDock(done,Dock.Right);row.Children.Add(done);
 var cancel=new Button{Content="Cancel",Margin=new Thickness(0,0,8,0),IsCancel=true};
 DockPanel.SetDock(cancel,Dock.Right);row.Children.Add(cancel);
 add.Click+=(s,e)=>{using(var dlg=new System.Windows.Forms.FolderBrowserDialog()){dlg.ShowNewFolderButton=true;if(dlg.ShowDialog()==System.Windows.Forms.DialogResult.OK){
 var key=type.SelectedItem+"\t"+dlg.SelectedPath;
 foreach(string prev in list.Items.Cast<string>().Where(x=>string.Equals(x.Split('\t')[1],dlg.SelectedPath,StringComparison.OrdinalIgnoreCase)).ToArray())list.Items.Remove(prev);
 list.Items.Add(key);list.SelectedItem=key;list.ScrollIntoView(key);}}};
 remove.Click+=(s,e)=>{if(list.SelectedIndex>=0)list.Items.RemoveAt(list.SelectedIndex);};done.Click+=(s,e)=>win.DialogResult=true;
 if(win.ShowDialog()==true){UI<ComboBox>("Family").SelectedIndex=0;Input("Query").Clear();folders=list.Items.Cast<string>().Distinct().ToList();save("folders2",folders);Refresh();}
 }
 void Start(string[] args){
 testing=args.Length>0&&args[0]=="--test";
 var app=new Application();
 int theme=LoadAppearance();
 w=(Window)XamlReader.Load(typeof(Library).Assembly.GetManifestResourceStream("Library.xaml"));
 w.Width=Math.Min(w.Width,SystemParameters.WorkArea.Width);
 w.Height=Math.Min(w.Height,SystemParameters.WorkArea.Height);
 Appearance(theme);
 MakeNavigation();
 UI<WrapPanel>("Cards").SizeChanged+=(s,e)=>{if(e.WidthChanged)FitCards();};
 if(!testing){
 folders=read("folders2").Where(f=>f.Split('\t').Length==2).Select(f=>Regex.Replace(f,@"^(Artwork|Placeable files)\t","Artwork Library\t")).ToList();
 if(!File.Exists(data("folders2")))foreach(var d in read("folder"))if(d.Length>0)folders.Add("Auto\t"+d);
 stars=read("stars").ToList();foreach(var line in read("tags2")){var t=line.Split('\t');if(t.Length==2)tags[t[0]]=t[1];}}
 On("AddSymbol",()=>AddSymbol(null));On("ArtSymbol",()=>AddSymbol(chosen));
 On("NewPack",NewPack);
 On("PackReport",()=>{var selected=ActivePack();if(selected==null)return;
 var path=Path.Combine(IndexDir(selected),"report.txt");
 if(File.Exists(path))Process.Start(new ProcessStartInfo(path){UseShellExecute=true});
 else Say("PackStatus","Refresh this pack to generate its report.");});On("ConnectPack",ConnectPack);On("SyncPack",RefreshPack);On("ExportPack",ExportPack);On("Disconnect",DisconnectPack);On("LocalCopy",CopyToLocal);
 On("EmbedArt",()=>PlaceArt(true));On("CopyArt",()=>{Clipboard.SetText(chosen.p);Say("Feedback","Path copied");});
 On("Guide",()=>Process.Start(Path.Combine(root,"Start here.txt")));
 On("Split",()=>new Split(this).Show());On("ProofPress",RunProofPress);On("Hardware",ProofHardware);On("Sources",Manage);On("Rescan",Refresh);On("Banner",Banner);On("Clear",()=>{Input("Query").Clear();Input("Query").Focus();});UI<ComboBox>("Family").SelectionChanged+=(s,e)=>{if(!setting)FilterChanged();};
 On("Next",()=>Draw(page+1));On("Prev",()=>Draw(page-1));
 On("Star",()=>{var p=chosen.ID;if(Star(chosen))stars.RemoveAll(f=>string.Equals(p,f,StringComparison.OrdinalIgnoreCase));else stars.Add(p);save("stars",stars);Draw(page);});
 On("SaveTags",()=>{tags[chosen.ID]=Input("Tags").Text.Replace('\t',' ');save("tags2",tags.Select(t=>t.Key+"\t"+t.Value));Draw(page);});
 On("Reveal",()=>Process.Start("explorer.exe","/select,\""+chosen.p+"\""));
 On("Action",()=>{if(chosen.kind=="Artwork Library"){PlaceArt(false);return;}if(chosen.sheet!=null){SendPreset(chosen);return;}if(Native(chosen)){BuildIndex(chosen);return;}if(!File.Exists(chosen.p))throw new IOException("File unavailable. Reconnect the folder and refresh.");
 if(chosen.kind=="Mockups"){Process.Start(new ProcessStartInfo(chosen.p){UseShellExecute=true});return;}if(chosen.kind=="Textures"){Directory.CreateDirectory(home);File.WriteAllText(data("selected"),chosen.p,new UTF8Encoding(false));Say("Feedback","Ready in Illustrator");}
 else{Clipboard.SetText(chosen.p);Say("Feedback","Path copied");}});
 queryTimer.Tick+=(s,e)=>Draw(0);
 Input("Query").TextChanged+=(s,e)=>{
    bool empty=Input("Query").Text.Length==0;
    UI<TextBlock>("SearchHint").Visibility=empty?Visibility.Visible:Visibility.Collapsed;
    B("Clear").Visibility=empty?Visibility.Collapsed:Visibility.Visible;
    queryTimer.Stop();queryTimer.Start();
 };
 previewTimer.Tick+=(s,e)=>LoadVisible();
 UI<ScrollViewer>("Scroll").ScrollChanged+=(s,e)=>Schedule();
 w.StateChanged+=(s,e)=>Schedule();
 w.Closed+=(s,e)=>{queryTimer.Stop();previewTimer.Stop();};

 w.KeyDown+=(s,e)=>{if(e.Key==Key.F&&Keyboard.Modifiers==ModifierKeys.Control){Input("Query").Focus();Input("Query").SelectAll();e.Handled=true;}};
 if(testing){w.Width=1140;w.Height=760;w.ShowInTaskbar=false;w.WindowStartupLocation=WindowStartupLocation.Manual;w.Left=-30000;w.Top=-30000;}
 if(!testing)ConnectUpdates(args.Contains("--updated"));
 w.Loaded+=async(s,e)=>{try{await Reload();}catch(Exception ex){if(testing)throw;B("Rescan").IsEnabled=B("Sources").IsEnabled=true;MessageBox.Show(w,ex.Message);return;}if(testing){
 category=3;Families();Input("Query").Text="fashion";await Task.Delay(1100);w.UpdateLayout();
 var b=new RenderTargetBitmap((int)w.ActualWidth,(int)w.ActualHeight,96,96,PixelFormats.Pbgra32);b.Render((Visual)w.Content);var png=new PngBitmapEncoder();png.Frames.Add(BitmapFrame.Create(b));using(var file=File.Create(args[1]+".png"))png.Save(file);
 var report=all.GroupBy(a=>a.kind).Select(g=>g.Key+" "+g.Count()).ToList();
 Input("Query").Text="western";Draw(0);report.Add("western "+lastCount);
 Input("Query").Text="distress";Draw(0);report.Add("distress "+lastCount);
 File.WriteAllLines(args[1]+".txt",report);CheckBanner(args[1]);if(args.Length>2)await new Split(this).Test(Path.GetFullPath(args[2]),args[1]+"-split");w.Close();}};
 app.Run(w);
 }
 [STAThread] static void Main(string[] args){try{new Library().Start(args);}catch(Exception ex){if(args.Length>1)File.WriteAllText(args[1]+".txt",ex.ToString());else MessageBox.Show(ex.Message);Environment.ExitCode=1;}}
}





