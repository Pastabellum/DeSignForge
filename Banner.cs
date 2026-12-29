using System;
using System.IO;
using System.Globalization;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using Microsoft.Win32;
partial class Library{
 static string Num(double v){return v.ToString("0.######",CultureInfo.InvariantCulture);}
 class Plan{
 public double W,H,B,S,I,D,L,T,scale;public int sides,logos,markColor;public bool exact,crop;
 public List<Point> holes=new List<Point>();public List<double[]> tiles=new List<double[]>();
 public string label;public string[] rows;
 public Plan(double[] v,int mode,int repeat,bool fixedPitch,string file,bool cross,int tint,int ink=0){crop=cross;markColor=ink;
 W=v[0];H=v[1];B=v[2];S=v[3];I=v[4];D=v[5];L=v[6];T=v[7];sides=mode;logos=repeat;exact=fixedPitch;
 if(v.Any(a=>a<=0||a>2100||double.IsNaN(a)))throw new Exception("Enter positive inches up to 2100.");
 double footprint=D+(ink==2?.04:0);
 if(mode!=3 && (I+footprint/2>=B || D<0.025))throw new Exception("Fit the mark and its outline inside the hem. Check offset and size.");
 if(mode!=3&&(2*I>=Math.Min(W,H)||footprint>=2*I||footprint>=S||footprint>=Math.Min(W,H)-2*I))throw new Exception("Check the inset, spacing and mark size.");
 if(T>B)throw new Exception("Logo height must fit inside the bleed.");
 if((W+H)/Math.Min(S,L)>1000)throw new Exception("Choose wider spacing.");
 scale=Math.Max(W,H)+2*B<=216?1:10;
 if((Math.Max(W,H)+2*B)/scale>216)throw new Exception("Outer size exceeds 2160 inches.");
 var x=mode==3?null:Steps(W);var y=mode==0?Steps(H):null;
 if(mode!=3){
 foreach(var a in x)if(mode!=2||a==x.First()||a==x.Last()){holes.Add(new Point(a,-I));holes.Add(new Point(a,H+I));}
 if(mode==0)foreach(var a in y.Skip(1).Take(y.Count-2)){holes.Add(new Point(-I,a));holes.Add(new Point(W+I,a));}}
 if(file!="None"){
 Edge(W,0);Edge(W,2);if(repeat==0){Edge(H,1);Edge(H,3);}}
 label=holes.Count+" grommet marks    "+tiles.Count+" logos";
 if(mode<2)label+="\nHorizontal gap "+Gaps(x)+(mode==0?"    Vertical gap "+Gaps(y):"");
 var list=new List<string>{"SF4",string.Join(" ",new[]{W,H,B,D,T,scale,crop?1:0,tint,ink}.Select(Num)),file};
 list.AddRange(holes.Select(p=>"M "+Num(p.X)+" "+Num(p.Y)));
 list.AddRange(tiles.Select(t=>"L "+string.Join(" ",t.Select(Num))));rows=list.ToArray();
 }
 List<double> Steps(double len){
 double span=len-2*I;int n=(int)Math.Ceiling(span/S-1e-10);n=Math.Max(1,n);
 var a=new List<double>{I};for(int j=1;j<n;j++)a.Add(I+j*(exact?S:span/n));a.Add(len-I);
 if(a.Last()-a[a.Count-2]<=D)throw new Exception("Last gap too short. Choose even spacing.");return a;}
 string Gaps(List<double> a){double last=a.Last()-a[a.Count-2],first=a[1]-a[0];return first.ToString("0.##")+"″"+(Math.Abs(first-last)>.00001?", last "+last.ToString("0.##")+"″":"");}
 void Edge(double len,int side){
 bool horizontal=side%2==0;
 var cuts=new List<double>{0};
 foreach(var p in holes)if(side==0?p.Y<0:side==1?p.X>W:side==2?p.Y>H:p.X<0)cuts.Add(horizontal?p.X:p.Y);
 cuts.Add(len);cuts.Sort();
 for(int j=1;j<cuts.Count;j++){
 double width=cuts[j]-cuts[j-1];
 if(cuts.Count>2&&width<Math.Max(2*D,Math.Min(.5*L,1.0)))continue;
 int n=Math.Max(1,(int)Math.Round(width/L,MidpointRounding.AwayFromZero));double pitch=width/n;
 double max=Math.Min(pitch*.85,pitch-D-.06);
 if(max<=.04)continue;
 for(int i=0;i<n;i++){double u=cuts[j-1]+(i+.5)*pitch;
 tiles.Add(new[]{side==1?W+B/2:side==3?-B/2:u,side==0?-B/2:side==2?H+B/2:u,side*90.0,max});}}
 }

 }
 static void ShowPlan(Canvas c,Plan p){
 c.Children.Clear();double z=Math.Min(480/(p.W+2*p.B),240/(p.H+2*p.B)),x=255-z*p.W/2,y=140-z*p.H/2;
 Action<Shape,double,double,double,double,string> add=(s,a,b,w,h,color)=>{s.Width=w;s.Height=h;s.Fill=Paint(color);Canvas.SetLeft(s,x+a*z-w/2);Canvas.SetTop(s,y+b*z-h/2);c.Children.Add(s);};
 add(new Rectangle(),p.W/2,p.H/2,(p.W+2*p.B)*z,(p.H+2*p.B)*z,"#9FDACA");
 add(new Rectangle{Stroke=Paint("#288775"),StrokeThickness=1},p.W/2,p.H/2,p.W*z,p.H*z,"White");
 foreach(var t in p.tiles){bool horiz=t[2]%180==0;double l=Math.Min(t[3],4*p.T)*z,h=Math.Max(1,p.T*z);add(new Rectangle(),t[0],t[1],horiz?l:h,horiz?h:l,"#006855");}
 double size=Math.Max(6,p.D*z);foreach(var a in p.holes){string ink=p.markColor==1?"White":"#161616";if(p.crop){if(p.markColor==2){add(new Rectangle(),a.X,a.Y,size+4,4,"White");add(new Rectangle(),a.X,a.Y,4,size+4,"White");}add(new Rectangle(),a.X,a.Y,size+4,2,ink);add(new Rectangle(),a.X,a.Y,2,size+4,ink);}else{if(p.markColor==2)add(new Ellipse(),a.X,a.Y,size+4,size+4,"White");add(new Ellipse(),a.X,a.Y,size,size,ink);}}
 }
 void Banner(){OpenPlan(null);}
 void CheckBanner(string prefix){OpenPlan(prefix);}
 // Only migrate the exact default serialized by each earlier release. Keep the
 // field order, user overrides and the last linked file across upgrades.
 const string BannerSettingsVersion="3";
 static string[] BannerSettings(string[] saved){
    var values=new[]{"96","36","1","24","0.5","0.25","12","0.65","0","0","0","0","","0","0","0",BannerSettingsVersion};
    Array.Copy(saved,values,Math.Min(saved.Length,values.Length));
    if((saved.Length<values.Length && values[5]=="0.125") ||
       (values[16]=="2" && values[5]=="0.75"))values[5]="0.25";
    values[16]=BannerSettingsVersion;
    return values;
 }

 static void BannerSection(StackPanel parent,string label){
    bool first=parent.Children.Count==0;
    if(!first)parent.Children.Add(new Border{Height=1,Background=ThemeBrush("Line"),Margin=new Thickness(0,10,0,12)});
    var heading=new DockPanel{Margin=new Thickness(0,0,0,9)};
    var unit=new TextBlock{Text="Inches",Foreground=ThemeBrush("Muted"),FontSize=12,VerticalAlignment=VerticalAlignment.Center};
    if(first){DockPanel.SetDock(unit,Dock.Right);heading.Children.Add(unit);}
    heading.Children.Add(new TextBlock{Text=label,FontSize=16,FontWeight=FontWeights.SemiBold});
    parent.Children.Add(heading);
 }

 void OpenPlan(string test){
    var area=SystemParameters.WorkArea;
    var win=new Window{
        Title="Banner setup — DeSignForge",Owner=w,MinWidth=750,MinHeight=460,
        Width=Math.Min(976,area.Width),Height=Math.Min(730,area.Height),
        WindowStartupLocation=WindowStartupLocation.CenterOwner
    };
    var outer=new Grid{Background=ThemeBrush("Workspace")};
    win.Content=outer;
    outer.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(372)});
    outer.ColumnDefinitions.Add(new ColumnDefinition());
    var fields=new StackPanel{Margin=new Thickness(20,16,20,12)};
    var form=new ScrollViewer{Content=fields,Background=ThemeBrush("Surface"),VerticalScrollBarVisibility=ScrollBarVisibility.Auto};
    outer.Children.Add(new Border{Child=form,BorderBrush=ThemeBrush("Line"),BorderThickness=new Thickness(0,0,1,0)});

    var old=BannerSettings(test==null?read("banner-settings"):new string[0]);
    var inputs=new List<TextBox>();
    Action<string[]> numbers=names=>{
        var row=new UniformGrid{Rows=1,Columns=names.Length,Margin=new Thickness(-4,0,-4,0)};
        fields.Children.Add(row);
        foreach(string name in names){
            var cell=new StackPanel{Margin=new Thickness(4,0,4,6)};
            var input=new TextBox{Text=old[inputs.Count],Padding=new Thickness(7,5,7,5)};
            System.Windows.Automation.AutomationProperties.SetName(input,name+" in inches");
            cell.Children.Add(new TextBlock{Text=name,FontSize=12,Foreground=ThemeBrush("Muted"),Margin=new Thickness(0,0,0,3)});
            cell.Children.Add(input);
            row.Children.Add(cell);
            inputs.Add(input);
        }
    };
    Func<string,int,string[],ComboBox> combo=(name,k,options)=>{
        int n;
        int.TryParse(old[k],out n);
        var cb=new ComboBox{
            ItemsSource=options,SelectedIndex=Math.Max(0,Math.Min(options.Length-1,n)),
            Margin=new Thickness(0,0,0,6),ToolTip=name
        };
        System.Windows.Automation.AutomationProperties.SetName(cb,name);
        fields.Children.Add(cb);
        return cb;
    };

    BannerSection(fields,"Finished size");
    numbers(new[]{"Width","Height","Bleed per edge"});
    BannerSection(fields,"Grommet marks");
    var marks=combo("Edges with grommets",8,new[]{"All edges","Top and bottom","Corners only","No marks"});
    numbers(new[]{"Spacing","Hem offset","Mark size"});
    inputs[3].ToolTip="Maximum gap in even mode, or center-to-center distance in exact mode.";
    inputs[4].ToolTip="Distance from the finished edge outward to the center of the mark.";
    inputs[5].ToolTip="Cross width or dot diameter, excluding the white outline. Standard crosses print with a 1 pt stroke.";
    var spacing=combo("Grommet spacing",9,new[]{"Even spacing up to the limit","Exact spacing with a shorter final gap"});
    var style=combo("Mark shape",13,new[]{"Cross with open center","Solid dot"});
    var markColor=combo("Mark color",15,new[]{"Black","White","Black with white outline"});

    BannerSection(fields,"Bleed logos");
    var source=combo("Logo source",11,new[]{"Selected Illustrator logo","Linked logo file","No logos"});
    string path=old[12];
    var fileName=new TextBlock{TextTrimming=TextTrimming.CharacterEllipsis,TextWrapping=TextWrapping.NoWrap,TextAlignment=TextAlignment.Center};
    var browse=new Button{Content=fileName,HorizontalContentAlignment=HorizontalAlignment.Stretch,Margin=new Thickness(0,0,0,6)};
    System.Windows.Automation.AutomationProperties.SetName(browse,"Choose logo file");
    fields.Children.Add(browse);
    numbers(new[]{"Target spacing","Max height"});
    var sides=combo("Edges with logos",10,new[]{"All edges","Top and bottom"});
    var tint=combo("Logo appearance",14,new[]{"Original colors","Solid white","Solid black","White rounded backing"});

    // Keep the create and save controls in reach while the form scrolls.
    var right=new DockPanel{Margin=new Thickness(22,18,22,20)};
    Grid.SetColumn(right,1);
    outer.Children.Add(right);
    var actions=new StackPanel{Margin=new Thickness(0,10,0,0)};
    DockPanel.SetDock(actions,Dock.Bottom);
    right.Children.Add(actions);
    var note=new TextBlock{TextWrapping=TextWrapping.Wrap,Foreground=ThemeBrush("Muted")};
    actions.Children.Add(new ScrollViewer{
        Content=note,MaxHeight=88,VerticalScrollBarVisibility=ScrollBarVisibility.Auto,Margin=new Thickness(0,0,0,12)
    });
    var go=new Button{Content="Create banner in Illustrator",MinHeight=40};
    Primary(go);
    actions.Children.Add(go);
    var saveOnly=new Button{Content="Save setup for Illustrator panel",Margin=new Thickness(0,7,0,0),MinHeight=34};
    actions.Children.Add(saveOnly);

    var preview=new StackPanel();
    right.Children.Add(new ScrollViewer{Content=preview,VerticalScrollBarVisibility=ScrollBarVisibility.Auto});
    var heading=new DockPanel{Margin=new Thickness(0,0,0,12)};
    var scaleLabel=new TextBlock{Foreground=ThemeBrush("Muted"),VerticalAlignment=VerticalAlignment.Center};
    DockPanel.SetDock(scaleLabel,Dock.Right);
    heading.Children.Add(scaleLabel);
    heading.Children.Add(new TextBlock{Text="Banner preview",FontWeight=FontWeights.SemiBold,FontSize=19});
    preview.Children.Add(heading);
    var canvas=new Canvas{Width=510,Height=280};
    var view=new Viewbox{Child=canvas,Stretch=Stretch.Uniform,MaxHeight=400};
    var frame=new Border{Child=view,Background=ThemeBrush("Canvas"),BorderBrush=ThemeBrush("Line"),
        BorderThickness=new Thickness(1),CornerRadius=new CornerRadius(5)};
    var legend=new TextBlock{FontSize=12,TextWrapping=TextWrapping.Wrap,Foreground=ThemeBrush("Muted"),Margin=new Thickness(0,7,0,0)};
    var size=new TextBlock{FontWeight=FontWeights.SemiBold,FontSize=16,Margin=new Thickness(0,18,0,4),TextWrapping=TextWrapping.Wrap};
    var summary=new TextBlock{TextWrapping=TextWrapping.Wrap,LineHeight=22};
    preview.Children.Add(frame);
    preview.Children.Add(legend);
    preview.Children.Add(size);
    preview.Children.Add(summary);

    Plan current=null;
    Action update=()=>{
        bool linked=source.SelectedIndex==1, hasLogos=source.SelectedIndex!=2;
        browse.Visibility=linked?Visibility.Visible:Visibility.Collapsed;
        browse.IsEnabled=linked;
        fileName.Text="Choose logo file…";
        if(linked&&path!=""){
            try{fileName.Text=System.IO.Path.GetFileName(path);}
            catch(ArgumentException){fileName.Text="Choose a replacement logo…";}
        }
        browse.ToolTip=path==""?"Choose a linked logo file":path;
        spacing.IsEnabled=marks.SelectedIndex<2;
        style.IsEnabled=markColor.IsEnabled=marks.SelectedIndex!=3;
        tint.IsEnabled=sides.IsEnabled=hasLogos;
        try{
            string logo=source.SelectedIndex==0?"Selection":hasLogos?path:"None";
            var v=inputs.Select(t=>double.Parse(t.Text.Trim().Replace(',','.'),NumberStyles.AllowDecimalPoint,CultureInfo.InvariantCulture)).ToArray();
            if(linked&&(tint.SelectedIndex==1||tint.SelectedIndex==2))
                throw new Exception("Linked logos can use original colors or a white backing. Select vector art in Illustrator for solid colors.");
            current=new Plan(v,marks.SelectedIndex,sides.SelectedIndex,spacing.SelectedIndex==1,logo,style.SelectedIndex==0,
                hasLogos?tint.SelectedIndex:0,markColor.SelectedIndex);
            ShowPlan(canvas,current);
            scaleLabel.Text="Scale 1:"+current.scale;
            legend.Text=(current.tiles.Count>0?"Green bars show logo positions. ":"")+(current.holes.Count>0?"Marks are enlarged.":"");
            size.Text=Num(current.W+2*current.B)+" × "+Num(current.H+2*current.B)+" in with bleed";
            summary.Text=current.label;
            if(current.holes.Count>0&&current.crop)
                summary.Text+="\nCross stroke at print size   "+Num(Math.Min(1,current.D*72*.12))+" pt";
            saveOnly.IsEnabled=go.IsEnabled=!linked||File.Exists(path);
            note.Foreground=ThemeBrush(go.IsEnabled?"Muted":"Danger");
            if(!go.IsEnabled)note.Text=path==""?"Choose a logo file.":"Logo file unavailable. Reconnect the drive or choose another file.";
            else{
                bool white=(current.holes.Count>0&&current.markColor!=0)||(hasLogos&&(tint.SelectedIndex==1||tint.SelectedIndex==3));
                note.Text=(current.scale==10?"Print at 1000%. ":"")+"Bleed is included. Do not add bleed on export."+
                    (white?" White areas use zero CMYK.":"");
            }
        }catch(Exception ex){
            canvas.Children.Clear();
            scaleLabel.Text=legend.Text=size.Text=summary.Text="";
            note.Foreground=ThemeBrush("Danger");
            note.Text=ex is FormatException?"Enter each measurement in decimal inches.":ex.Message;
            saveOnly.IsEnabled=go.IsEnabled=false;
        }
    };
 foreach(var t in inputs)t.TextChanged+=(s,e)=>update();foreach(var cb in new[]{marks,spacing,sides,source,style,tint,markColor})cb.SelectionChanged+=(s,e)=>update();
 // A link choice is independent of Send. Do not save unfinished dimensions or
 // change the plan Illustrator reads until the user actually sends a setup.
 Action persist=()=>{if(test==null)save("banner-settings",old);else File.WriteAllLines(test+".settings",old);};
 Action<string> link=file=>{
 path=file;old[11]="1";old[12]=path;
 old[14]=tint.SelectedIndex.ToString();update();persist();
 };
 browse.Click+=(s,e)=>Safe(()=>{
 var dlg=new OpenFileDialog{Filter="Logo files|*.ai;*.pdf;*.eps;*.png;*.jpg;*.jpeg;*.tif;*.psd",CheckFileExists=true};
 if(File.Exists(path)){dlg.InitialDirectory=System.IO.Path.GetDirectoryName(path);dlg.FileName=System.IO.Path.GetFileName(path);}
 if(dlg.ShowDialog(win)==true)link(dlg.FileName);
 });
 win.Activated+=(s,e)=>{if(!sending&&source.SelectedIndex==1&&File.Exists(path)!=go.IsEnabled)update();};
 Func<bool> savePlan=()=>{
 if(sending){note.Text="Wait for the current Illustrator transfer.";return false;}
 update();if(!go.IsEnabled)return false;
 old=inputs.Select(t=>t.Text).Concat(new[]{marks.SelectedIndex.ToString(),spacing.SelectedIndex.ToString(),sides.SelectedIndex.ToString(),
 source.SelectedIndex.ToString(),path,style.SelectedIndex.ToString(),tint.SelectedIndex.ToString(),markColor.SelectedIndex.ToString(),BannerSettingsVersion}).ToArray();
 persist();save("banner-plan",current.rows);return true;
 };
 saveOnly.Click+=(s,e)=>Safe(()=>{
 if(savePlan())note.Text="Setup saved. "+(source.SelectedIndex==0?"Select one grouped logo. ":"")+"In the DeSignForge panel, click Create banner from saved setup.";
 });
 go.Click+=async(s,e)=>{
 bool started=false;
 try{
 if(!savePlan())return;
 string script=System.IO.Path.Combine(root,"Create Banner.jsx");
 if(!File.Exists(script))throw new Exception("Missing Create Banner.jsx. Reinstall Studio.");
 sending=started=true;fields.IsEnabled=go.IsEnabled=saveOnly.IsEnabled=false;
 note.Text="Confirm the new document in Illustrator. The setup is saved.";
 string result=await Execute("$.evalFile(File("+Encoded(script)+"));",source.SelectedIndex!=0);
 note.Text=string.IsNullOrWhiteSpace(result)||result=="undefined"?"Check Illustrator for the result before retrying.":result;
 }catch(Exception ex){
 note.Text=(started?"Check Illustrator before retrying. The saved setup is available from the DeSignForge panel. ":"")+ex.Message;
 }finally{
 if(started){sending=false;fields.IsEnabled=true;string status=note.Text;update();if(go.IsEnabled)note.Text=status;}
 }
 };

 update();if(test==null){win.ShowDialog();return;}
 File.WriteAllLines(test+".plan",current.rows);if(current.holes.Count!=12||current.tiles.Count<1||current.D!=.25)throw new Exception("Default layout");
 var legacy=old.Take(16).ToArray();legacy[5]="0.125";legacy[12]="legacy-logo.ai";
 var migrated=BannerSettings(legacy);
 if(migrated[5]!="0.25"||migrated[12]!=legacy[12])throw new Exception("Legacy banner settings");
 var previous=old.ToArray();previous[16]="2";previous[5]="0.75";previous[12]="previous-logo.ai";
 migrated=BannerSettings(previous);
 if(migrated[5]!="0.25"||migrated[16]!=BannerSettingsVersion||migrated[12]!=previous[12])throw new Exception("RC5 banner settings");
 legacy[5]="0.375";previous[5]="0.125";migrated[5]="0.75";
 if(BannerSettings(legacy)[5]!="0.375"||BannerSettings(previous)[5]!="0.125"||BannerSettings(migrated)[5]!="0.75")
    throw new Exception("Custom mark size");
 source.SelectedIndex=1;inputs[0].Text="";
 link(System.IO.Path.GetFullPath(test+".png"));
 var reopened=BannerSettings(File.ReadAllLines(test+".settings"));
 if(reopened[11]!="1"||reopened[12]!=path||reopened[0]!="96")throw new Exception("Remember linked logo independently of dimensions");
 inputs[0].Text="96";
 if(!go.IsEnabled||current.rows[2]!=path)throw new Exception("Linked logo plan");
 source.SelectedIndex=2;
 if(current.rows[2]!="None")throw new Exception("No logos");
 source.SelectedIndex=1;
 if(current.rows[2]!=path)throw new Exception("Restore linked logo");
 path=test+".missing";update();
 if(go.IsEnabled)throw new Exception("Unavailable linked logo");
 source.SelectedIndex=2;
 marks.SelectedIndex=3;inputs[4].Text="0.1";
 if(!go.IsEnabled||current.holes.Count!=0)throw new Exception("No marks should ignore the mark footprint");
 marks.SelectedIndex=0;inputs[4].Text="0.5";
 for(int color=0;color<3;color++)for(int shape=0;shape<2;shape++){
 markColor.SelectedIndex=color;style.SelectedIndex=shape;
 if(!go.IsEnabled||!current.rows[1].EndsWith(" "+color))throw new Exception("Mark color plan");
 File.WriteAllLines(test+"-ink-"+color+"-"+shape+".plan",current.rows);}
 source.SelectedIndex=0;markColor.SelectedIndex=0;
 for(int j=0;j<4;j++){tint.SelectedIndex=j;style.SelectedIndex=j%2;File.WriteAllLines(test+"."+j,current.rows);}tint.SelectedIndex=0;style.SelectedIndex=0;
 foreach(int pitch in new[]{6,12,24})foreach(int width in new[]{48,96,115,350}){inputs[0].Text=width.ToString();inputs[3].Text=pitch.ToString();if(current.holes.Any(pt=>pt.X>=0&&pt.X<=current.W&&pt.Y>=0&&pt.Y<=current.H)||!go.IsEnabled||current.holes.Distinct().Count()!=current.holes.Count||current.scale!=(width>214?10:1))throw new Exception("Plan test");}
 File.WriteAllLines(test+".large",current.rows);inputs[0].Text="96";inputs[3].Text="24";
 outer.Measure(new Size(860,660));outer.Arrange(new Rect(0,0,860,660));outer.UpdateLayout();
 var bmp=new RenderTargetBitmap(860,660,96,96,PixelFormats.Pbgra32);bmp.Render(outer);var png=new PngBitmapEncoder();png.Frames.Add(BitmapFrame.Create(bmp));using(var f=File.Create(test+"-banner.png"))png.Save(f);
 }
}

