using System;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Markup;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Globalization;
using Microsoft.Win32;
using RectShape=System.Windows.Shapes.Rectangle;
partial class Library {
 class Split {
 Library lib;Window win;Canvas view;ComboBox pages,axis;
 string source,stamp;int index,drag=-1;bool busy;
 double W,H,left,top,pw,ph;double[] seams={.5};BitmapImage bg;
 bool X{get{return axis.SelectedIndex==0;}}
 T Get<T>(string n) where T:class{return win.FindName(n) as T;}
 void Label(string n,string text){Get<TextBlock>(n).Text=text;}
 void State(string text,bool bad){
 Label("State",text);Get<TextBlock>("State").SetResourceReference(TextBlock.ForegroundProperty,bad?"Danger":"Positive");
 }
 async Task Browse(){
 if(busy)return;
 var dialog=new OpenFileDialog{Filter="Print PDF|*.pdf"};
 if(dialog.ShowDialog(win)==true)await Open(dialog.FileName,0);
 }
 static string DroppedPdf(DragEventArgs e){
 var files=e.Data.GetData(DataFormats.FileDrop) as string[];
 return files!=null&&files.Length==1&&files[0].EndsWith(".pdf",StringComparison.OrdinalIgnoreCase)?files[0]:null;
 }
 double Value(string n){double v;return double.TryParse(Get<TextBox>(n).Text.Trim(),NumberStyles.AllowDecimalPoint,CultureInfo.InvariantCulture,out v)&&v>0&&v<=100000?v:0;}
 double Span{get{return (X?W:H)*Value("Scale");}}
 static string N(double n){return n.ToString("0.###",CultureInfo.InvariantCulture);}
 static string Exact(double n){return n.ToString("R",CultureInfo.InvariantCulture);}
 public Split(Library owner){
 lib=owner;win=(Window)XamlReader.Load(typeof(Library).Assembly.GetManifestResourceStream("Split.xaml"));
 var workArea=SystemParameters.WorkArea;
 win.Width=Math.Min(win.Width,workArea.Width);
 win.Height=Math.Min(win.Height,workArea.Height);
 win.Owner=lib.w;view=Get<Canvas>("View");axis=Get<ComboBox>("Axis");pages=Get<ComboBox>("Pages");
 Get<TextBox>("Limit").Text=lib.testing?"52":lib.read("roll8").FirstOrDefault()??"";
 Get<Button>("Open").Click+=async(s,e)=>await Browse();
 win.PreviewKeyDown+=async(s,e)=>{
 if(e.Key==Key.O&&Keyboard.Modifiers==ModifierKeys.Control){e.Handled=true;if(!e.IsRepeat)await Browse();}
 };
 var drop=Get<Border>("Drop");
 drop.DragOver+=(s,e)=>{
 bool accepted=!busy&&DroppedPdf(e)!=null&&(e.AllowedEffects&DragDropEffects.Copy)!=0;
 drop.SetResourceReference(Border.BorderBrushProperty,accepted?"Accent":"Danger");
 e.Effects=accepted?DragDropEffects.Copy:DragDropEffects.None;e.Handled=true;
 };
 drop.DragLeave+=(s,e)=>drop.SetResourceReference(Border.BorderBrushProperty,"Line");
 drop.Drop+=async(s,e)=>{
 drop.SetResourceReference(Border.BorderBrushProperty,"Line");e.Handled=true;
 string pdf=DroppedPdf(e);
 if(pdf==null||(e.AllowedEffects&DragDropEffects.Copy)==0){e.Effects=DragDropEffects.None;return;}
 e.Effects=DragDropEffects.Copy;
 await Open(pdf,0);
 };
 Get<Button>("Export").Click+=async(s,e)=>await Export();
 Get<Button>("Plus").Click+=(s,e)=>Divide(seams.Length+2,false);
 Get<Button>("Minus").Click+=(s,e)=>Divide(seams.Length,false);
 Get<Button>("Fit").Click+=(s,e)=>Fit();
 foreach(var k in new[]{"Limit","Scale","Overlap"})Get<TextBox>(k).TextChanged+=(s,e)=>Draw();
 pages.SelectionChanged+=async(s,e)=>{if(!busy&&pages.SelectedIndex>=0)await Open(source,pages.SelectedIndex);};
 Get<Button>("Move").Click+=(s,e)=>SetSeam();
 Get<ComboBox>("Which").SelectionChanged+=(s,e)=>Position();
 Get<TextBox>("Position").KeyDown+=(s,e)=>{if(e.Key==Key.Enter)SetSeam();};
 Get<TextBox>("Scale").TextChanged+=(s,e)=>Position();
 axis.SelectionChanged+=(s,e)=>{if(bg!=null)Fit();else Position();};view.SizeChanged+=(s,e)=>Draw();
 lib.ThemeChanged+=Draw;
 win.Closed+=(s,e)=>lib.ThemeChanged-=Draw;
 view.MouseLeftButtonDown+=async(s,e)=>{if(busy)return;if(bg==null){await Browse();return;}int hit=Nearest(e.GetPosition(view));if(hit<0)return;drag=hit;Get<ComboBox>("Which").SelectedIndex=hit;view.CaptureMouse();};
 view.MouseMove+=(s,e)=>{if(bg==null||busy)return;var p=e.GetPosition(view);
 view.Cursor=(drag>=0||Nearest(p)>=0)?(X?Cursors.SizeWE:Cursors.SizeNS):Cursors.Arrow;
 DragTo(p);};
 view.MouseLeftButtonUp+=(s,e)=>{drag=-1;view.ReleaseMouseCapture();Draw();};
 view.LostMouseCapture+=(s,e)=>drag=-1;
 win.Closing+=(s,e)=>{if(busy)e.Cancel=true;};
 }
 public void Show(){win.ShowDialog();}
 int Nearest(Point p){
 if(p.X<left-13||p.X>left+pw+13||p.Y<top-13||p.Y>top+ph+13)return -1;
 double best=12;int hit=-1;for(int i=0;i<seams.Length;i++){var d=Math.Abs(X?p.X-left-seams[i]*pw:p.Y-top-seams[i]*ph);if(d<best){hit=i;best=d;}}return hit;}
 void Position(){
 int i=Get<ComboBox>("Which").SelectedIndex;
 Label("Measure",X?"From left (in)":"From top (in)");
 Get<TextBox>("Position").Text=i<0||i>=seams.Length?"":N(seams[i]*Span);
 }
 void SetSeam(){
 int i=Get<ComboBox>("Which").SelectedIndex;
 if(bg==null||busy||Span<=0||i<0)return;
 if(!Change(i,Value("Position")/Span))State("Enter a point between adjacent seams.",true);}
 bool Change(int i,double f){
 if(i<0||i>=seams.Length||f<=(i==0?0:seams[i-1])+.000001||f>=(i==seams.Length-1?1:seams[i+1])-.000001)return false;
 seams[i]=f;Position();Draw();return true;}
 void DragTo(Point p){
 if(drag<0||Span<=0)return;
 var f=X?(p.X-left)/pw:(p.Y-top)/ph;
 Change(drag,Math.Round(f*Span,2)/Span);}
 void Divide(int n,bool balance){
 n=Math.Min(100,Math.Max(2,n));seams=new double[n-1];double o=Value("Overlap");
 for(int i=1;i<n;i++)seams[i-1]=balance&&Span>n*o?((Span-o)*i/n+o/2)/Span:(double)i/n;
 var which=Get<ComboBox>("Which");which.ItemsSource=Enumerable.Range(1,n-1).ToArray();which.SelectedIndex=0;Position();Draw();}
 void Fit(){
 double o=Value("Overlap"),limit=Value("Limit");
 double n=limit>o?Math.Ceiling((Span-o)/(limit-o)-1e-9):2;
 Divide((int)Math.Min(100,Math.Max(2,n)),true);}
 void Box(double x,double y,double w,double h,Brush color){
 var r=new RectShape{Width=Math.Max(0,w),Height=Math.Max(0,h),Fill=color};Canvas.SetLeft(r,x);Canvas.SetTop(r,y);view.Children.Add(r);}
 void Tag(string label,double x,double y,Brush b,Brush text,double availableWidth,double availableHeight){
 var tag=new Border{Background=b,BorderBrush=text,BorderThickness=new Thickness(1),CornerRadius=new CornerRadius(4),Padding=new Thickness(6,3,6,3),Child=new TextBlock{Text=label,Foreground=text,TextWrapping=TextWrapping.NoWrap,FontSize=12,FontWeight=FontWeights.SemiBold}};
 tag.Measure(new Size(double.PositiveInfinity,double.PositiveInfinity));
 if(tag.DesiredSize.Width>availableWidth||tag.DesiredSize.Height>availableHeight)return;
 Canvas.SetLeft(tag,Math.Max(0,Math.Min(view.ActualWidth-tag.DesiredSize.Width,x-tag.DesiredSize.Width/2)));
 Canvas.SetTop(tag,Math.Max(0,Math.Min(view.ActualHeight-tag.DesiredSize.Height,y-tag.DesiredSize.Height/2)));
 view.Children.Add(tag);
 }
 static Grid WidthRow(int index,string size,string fit,Brush status){
 var row=new Grid{Margin=new Thickness(0,4,0,4)};
 row.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(37)});
 row.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1,GridUnitType.Star)});
 row.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1.2,GridUnitType.Star)});
 var number=new TextBlock{Text=index.ToString("00"),Foreground=ThemeBrush("Muted"),FontSize=13};
 var width=new TextBlock{Text=size,Foreground=ThemeBrush("Ink"),FontWeight=FontWeights.SemiBold,TextWrapping=TextWrapping.Wrap};
 var check=new TextBlock{Text=fit,TextAlignment=TextAlignment.Right,Foreground=status,FontSize=13,TextWrapping=TextWrapping.Wrap};
 Grid.SetColumn(width,1);Grid.SetColumn(check,2);
 row.Children.Add(number);row.Children.Add(width);row.Children.Add(check);
 return row;
 }
 void Draw(){
 var export=Get<Button>("Export");export.IsEnabled=false;
 var rows=Get<StackPanel>("Rows");rows.Children.Clear();view.Children.Clear();
 if(bg==null||busy||view.ActualWidth<100||view.ActualHeight<100)return;
 Get<Button>("Minus").IsEnabled=seams.Length>1;
 Get<Button>("Plus").IsEnabled=seams.Length<99;
 double z=Math.Min((view.ActualWidth-54)/W,(view.ActualHeight-88)/H);pw=W*z;ph=H*z;left=(view.ActualWidth-pw)/2;top=(view.ActualHeight-ph)/2;
 Box(left,top,pw,ph,new ImageBrush(bg));
 double o=Value("Overlap"),limit=Value("Limit"),scale=Value("Scale"),span=Span;
 Label("Number",(seams.Length+1)+" panels");
 Label("Dimensions",scale>0?N(W*scale)+"″ × "+N(H*scale)+"″":"Preview");
 Label("Rip",scale>0?"RIP "+N(scale*100)+"%":"");
 bool ok=limit>0&&o>0&&scale>0;
 int invalid=0;double a=0;
 var good=ThemeBrush("Positive");var bad=ThemeBrush("Danger");var neutral=ThemeBrush("Muted");
 for(int i=0;i<=seams.Length;i++){
 double b=i==seams.Length?1:seams[i],size=(b-a)*span+(i>0?o/2:0)+(i<seams.Length?o/2:0);
 bool over=limit>0&&size>limit+.000001,shorter=scale>0&&(b-a)*span<=o;
 Brush color=over||shorter?bad:ok?good:neutral;
 if(over||shorter){invalid++;Box(left+(X?pw*a:0),top+(X?0:ph*a),pw*(X?b-a:1),ph*(X?1:b-a),Paint("#53E21E3F"));}
 string width=scale>0&&o>0?N(size)+"″":"—";
 if(scale>0&&o>0)Tag(width,X?left+pw*(a+b)/2:left+24,X?top+ph+21:top+ph*(a+b)/2,
 color,ThemeBrush("Surface"),X?(b-a)*pw-4:pw/2-2,X?38:(b-a)*ph-1);
 string difference=size-limit<.0005?"<0.001":N(size-limit);
 string fit=over?"Over by "+difference+"″":shorter?"Too narrow":ok?"Fits":"";
 rows.Children.Add(WidthRow(i+1,width,fit,color));a=b;
 }
 for(int i=0;i<seams.Length;i++){
 double p=seams[i]*(X?pw:ph),thick=span>0?Math.Min(X?pw:ph,Math.Max(6,(X?pw:ph)*o/span)):6;
 Box(left+(X?p-thick/2:0),top+(X?0:p-thick/2),X?thick:pw,X?ph:thick,Paint("#88FFCB69"));
 // The two-tone guide remains visible on white stock and on dark artwork.
 Box(left+(X?p-2:-7),top+(X?-8:p-2),X?4:pw+14,X?ph+16:4,ThemeBrush("RailText"));
 Box(left+(X?p-1:-7),top+(X?-8:p-1),X?2:pw+14,X?ph+16:2,ThemeBrush("Rail"));
 double gap=Math.Min(i==0?1:seams[i]-seams[i-1],i+1==seams.Length?1:seams[i+1]-seams[i])*(X?pw:ph);
 if(gap>30||drag==i)Tag(X?"↔":"↕",left+(X?p:pw/2),top+(X?ph/2:p),ThemeBrush("Rail"),ThemeBrush("RailText"),
 double.PositiveInfinity,double.PositiveInfinity);
 }
 Label("Hint",drag>=0?"Seam "+(drag+1)+" at "+N(span*seams[drag])+"″ from the "+(X?"left.":"top."):
 "Drag a seam to move it or enter its position in inches.");
 State(!ok?"Enter a positive width, overlap and scale.":invalid>0?
 invalid+(invalid==1?" panel is":" panels are")+" outside limits. Adjust seams or use Auto fit.":
 "All "+(seams.Length+1)+" panels fit the roll width.",!ok||invalid>0);
 export.IsEnabled=ok&&invalid==0;
 }

 async Task<string> Run(params string[] args){
 string dir=Path.Combine(lib.root,"PDF");
 var info=new ProcessStartInfo(Path.Combine(dir,"python.exe"),"-B panels.py "+string.Join(" ",args.Select(a=>"\""+a+"\""))){WorkingDirectory=dir,UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true};
 using(var proc=Process.Start(info)){
 string msg=await proc.StandardOutput.ReadToEndAsync();await Task.Run(()=>proc.WaitForExit());
 if(proc.ExitCode!=0)throw new Exception(msg.Trim().Length>0?msg.Trim():"PDF engine could not process this page.");return msg.Trim();}}
 void Busy(bool b){busy=b;((DockPanel)win.Content).IsEnabled=!b;}
 async Task Open(string path,int page){
 if(busy)return;
 Busy(true);bg=null;drag=-1;Draw();
 if(source!=path)pages.Visibility=Visibility.Collapsed;
 source=path;index=page;stamp=null;
 Get<StackPanel>("EmptyArea").Visibility=Visibility.Visible;
 Get<TextBlock>("BrowseHint").Visibility=Visibility.Collapsed;
 Get<StackPanel>("SeamTools").IsEnabled=false;
 Get<StackPanel>("Output").Visibility=Visibility.Collapsed;
 Get<ComboBox>("Which").ItemsSource=null;Label("Number","—");
 Get<TextBlock>("File").ToolTip=path;Label("Rip","");Label("Hint","");
 view.Cursor=Cursors.Wait;
 string temp=Path.Combine(Path.GetTempPath(),Guid.NewGuid().ToString("N")+".bmp");
 Label("File",Path.GetFileName(path));Label("Empty","Rendering preview…");Label("Dimensions","Preview");State("Reading page…",false);
 try{
 var r=(await Run("preview",path,page.ToString(),temp)).Split(' ');
 W=double.Parse(r[0],CultureInfo.InvariantCulture);H=double.Parse(r[1],CultureInfo.InvariantCulture);stamp=r[3];
 int n=int.Parse(r[2]);pages.ItemsSource=Enumerable.Range(1,n).Select(v=>"Page "+v).ToArray();pages.SelectedIndex=page;pages.Visibility=n>1?Visibility.Visible:Visibility.Collapsed;
 using(var stream=File.OpenRead(temp)){var im=new BitmapImage();im.BeginInit();im.CacheOption=BitmapCacheOption.OnLoad;im.StreamSource=stream;im.EndInit();im.Freeze();bg=im;}
 Get<StackPanel>("EmptyArea").Visibility=Visibility.Collapsed;
 Get<StackPanel>("SeamTools").IsEnabled=true;
 Get<StackPanel>("Output").Visibility=Visibility.Visible;
 view.Cursor=Cursors.Arrow;}
 catch(Exception ex){
 view.Cursor=Cursors.Hand;
 Get<TextBlock>("BrowseHint").Visibility=Visibility.Visible;
 Label("Empty","Choose another PDF");State(ex.Message,true);
 }
 finally{Busy(false);try{File.Delete(temp);}catch(IOException){}if(bg!=null)Fit();}}
 async Task Export(){
 if(busy||!Get<Button>("Export").IsEnabled)return;
 using(var dlg=new System.Windows.Forms.FolderBrowserDialog{Description="Choose a location for a new numbered panel folder"}){
 if(dlg.ShowDialog()!=System.Windows.Forms.DialogResult.OK)return;
 string folder=Path.Combine(dlg.SelectedPath,Path.GetFileNameWithoutExtension(source)+" - p"+(index+1)+" - "+DateTime.Now.ToString("yyyyMMdd-HHmmss"));
 Busy(true);State("Writing and checking panels…",false);
 try{
 var args=new[]{"export",source,index.ToString(),folder,stamp,X?"X":"Y",Exact(Value("Scale")),Exact(Value("Limit")),Exact(Value("Overlap"))};
 await Run(args.Concat(seams.Select(v=>Exact(v*Span))).ToArray());
 try{lib.save("roll8",new[]{Exact(Value("Limit"))});}catch(IOException){}
 State("Exported "+(seams.Length+1)+" PDFs. Check dimensions in the RIP.",false);Process.Start("explorer.exe","\""+folder+"\"");}
 catch(Exception ex){State(ex.Message,true);}finally{Busy(false);DrawAfterExport();}}}
 void DrawAfterExport(){Get<Button>("Export").IsEnabled=true;}
 public async Task Test(string file,string dest){
 win.ShowInTaskbar=false;win.WindowStartupLocation=WindowStartupLocation.Manual;win.Left=-30000;win.Show();win.UpdateLayout();
 if(Get<StackPanel>("SeamTools").IsEnabled||Get<Button>("Export").IsEnabled)throw new Exception("Splitter enabled without PDF");
 await Open(file,0);win.UpdateLayout();Draw();win.UpdateLayout();
 if(Get<StackPanel>("EmptyArea").IsVisible||!Get<StackPanel>("SeamTools").IsEnabled||Get<StackPanel>("Rows").Children.Count!=seams.Length+1)
 throw new Exception("Splitter preview or widths missing");
 if(!Get<Button>("Export").IsEnabled)throw new Exception("Split test failed "+Get<TextBlock>("State").Text);
 var b=new RenderTargetBitmap((int)win.ActualWidth,(int)win.ActualHeight,96,96,PixelFormats.Pbgra32);b.Render((Visual)win.Content);
 var png=new PngBitmapEncoder();png.Frames.Add(BitmapFrame.Create(b));using(var f=File.Create(dest+".png"))png.Save(f);
 drag=Nearest(new Point(left+pw/2,top+ph/2));if(drag!=0)throw new Exception("No handle");DragTo(new Point(left+pw*.65,top+ph/2));win.UpdateLayout();
 if(Get<TextBox>("Position").Text!="62.4")throw new Exception("Wrong seam position");
 var red=new RenderTargetBitmap((int)win.ActualWidth,(int)win.ActualHeight,96,96,PixelFormats.Pbgra32);red.Render((Visual)win.Content);var enc=new PngBitmapEncoder();enc.Frames.Add(BitmapFrame.Create(red));using(var f=File.Create(dest+"-warning.png"))enc.Save(f);
 if(Get<Button>("Export").IsEnabled)throw new Exception("Overflow not blocked");drag=-1;Get<TextBox>("Position").Text="48";SetSeam();if(!Get<Button>("Export").IsEnabled)throw new Exception("Seam edit failed");win.Close();}
 }
 void ProofHardware(){
 if(sending)return;
 RunHardware();}
 async void RunHardware(){
 sending=true;B("Hardware").IsEnabled=B("Action").IsEnabled=false;
 try{
 if(Process.GetProcessesByName("Illustrator").Length==0)throw new Exception("Open your proof in Illustrator 2026.");
 string code=File.ReadAllText(Path.Combine(root,"Proof Hardware.jsx"));
 var result=await Execute(code.Substring(code.IndexOf('\n')+1));if(result!="Cancelled")MessageBox.Show(w,result,"DeSignForge");}
 catch(Exception ex){MessageBox.Show(w,ex.Message+"\nYou can also run Proof Hardware.jsx in Illustrator.","DeSignForge");}
 finally{B("Hardware").IsEnabled=B("Action").IsEnabled=true;sending=false;}}
}
