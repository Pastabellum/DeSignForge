using System;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using System.Runtime.InteropServices;
using System.Globalization;
using System.Reflection;

public class Job {
 static readonly JavaScriptSerializer json=new JavaScriptSerializer();
 string root=@"G:\My Drive\1-CUSTOMER ART FILES";
 string folder,files,art,part,original;
 FileStream stream;
 long length;
 static string Safe(string s) {
  if(string.IsNullOrWhiteSpace(s)||s.Length>210||s!=s.Trim()||s.EndsWith(".")||
    s.IndexOfAny(Path.GetInvalidFileNameChars())>=0||
    Regex.IsMatch(s,@"^(aux|con|prn|nul|com\d|lpt\d)(\.|$)",RegexOptions.IgnoreCase))
    throw new Exception("Check name in Setup: "+s);
  return s;
 }
 static string Sub(string parent,string s){
  var path=Path.Combine(parent,Safe(s));
  Directory.CreateDirectory(path);
  if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)throw new Exception("Linked folder requires manual review.");
  return path;
 }
 void Clear(){
  if(stream!=null){stream.Dispose();stream=null;}
  if(part!=null){File.Delete(part);part=null;}
 }
 static bool Equal(string a,string b){
  if(new FileInfo(a).Length!=new FileInfo(b).Length)return false;
  using(var x=File.OpenRead(a))using(var y=File.OpenRead(b)){
   var u=new byte[65536];var v=new byte[65536];int n;
   while((n=x.Read(u,0,u.Length))>0){
    if(y.Read(v,0,n)!=n)return false;
    for(int i=0;i<n;i++)if(u[i]!=v[i])return false;
   }
   return true;
  }
 }
 public class Item {public string title,w,h,qty,index;}
 public class Request {public string op,company,number,label,name,data;public long size;public Item[] items;}
 object Handle(Request r){
  if(r.op=="init"&&folder==null){
   if(!Directory.Exists(root))throw new Exception("Connect Google Drive first. Missing "+root);
   if(!Regex.IsMatch(r.number,@"^[0-9]{1,12}$"))throw new Exception("Invalid order");
   string label=Safe(r.label);
   folder=Sub(Sub(root,r.company),r.number);
   files=Sub(folder,"files");
   art=Path.Combine(folder,r.number+" - "+label+".ai");
   return new {path=folder,exists=File.Exists(art)};
  }
  if(files==null||art==null)throw new Exception("Start job first.");
  if(r.op=="begin"){
   Clear();
   original=Safe(r.name);
   if(!Regex.IsMatch(original,@"\.(ai|eps|pdf|psd|psb|svg|svgz|cdr|indd|idml|dwg|dxf|zip|rar|7z|jpg|jpeg|jfif|png|webp|bmp|gif|heic|avif|tiff?|docx?|xlsx?|pptx?|csv|txt|rtf|otf|ttf|mov|mp4)$",RegexOptions.IgnoreCase))throw new Exception("Unsupported file type");
   length=r.size;
   part=Path.Combine(files,Guid.NewGuid().ToString("N")+".partial");
   stream=new FileStream(part,FileMode.CreateNew,FileAccess.Write,FileShare.None);
  }else if(r.op=="chunk"&&stream!=null){
   byte[] b=Convert.FromBase64String(r.data);
   if(stream.Length+b.Length>length)throw new Exception("Unexpected download length");
   stream.Write(b,0,b.Length);
  }else if(r.op=="end"&&stream!=null){
   if(stream.Length!=length||length==0)throw new Exception("Incomplete file");
   stream.Dispose();stream=null;
   for(int n=1;;n++){
    var dest=Path.Combine(files,n==1?original:Path.GetFileNameWithoutExtension(original)+" ("+n+")"+Path.GetExtension(original));
    if(!File.Exists(dest)){File.Move(part,dest);part=null;return new {status="saved"};}
    if(Equal(part,dest)){Clear();return new {status="skipped"};}
   }
  }else if(r.op=="art"){
   Clear();
   if(!File.Exists(art)&&Directory.GetFiles(folder,"*.ai").Length>0)
    throw new Exception("Existing AI detected. Match its artwork name in Setup or open it manually.");
   if(r.items==null||r.items.Length>100)throw new Exception("Review product count.");
   var boards=new List<object>();
   foreach(var p in r.items){
    double w=double.Parse(p.w,NumberStyles.AllowDecimalPoint,CultureInfo.InvariantCulture);
    double h=double.Parse(p.h,NumberStyles.AllowDecimalPoint,CultureInfo.InvariantCulture);
    if(!(w>0&&h>0&&w<=2160&&h<=2160))throw new Exception("Review dimensions.");
    boards.Add(new {index=SafeTitle(p.index??""),title=SafeTitle(p.title),w=w,h=h,qty=SafeTitle(p.qty??"")});
   }
   var spec=new {path=art.Replace('\\','/'),items=boards};
   var script=File.ReadAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"setup.jsx"));
   string literal=json.Serialize(spec).Replace("\u2028","\\u2028").Replace("\u2029","\\u2029");
   object ai;
   try{ai=Marshal.GetActiveObject("Illustrator.Application.30");}
   catch{
    var t=Type.GetTypeFromProgID("Illustrator.Application.30")??Type.GetTypeFromProgID("Illustrator.Application");
    if(t==null)throw new Exception("Check Illustrator installation.");
    ai=Activator.CreateInstance(t);
   }
   try{
    object result=ai.GetType().InvokeMember("DoJavaScript",BindingFlags.InvokeMethod|BindingFlags.OptionalParamBinding,null,ai,new object[]{script+"("+literal+");",Type.Missing,Type.Missing});
    return new {status=Convert.ToString(result)};
   }finally{if(Marshal.IsComObject(ai))Marshal.ReleaseComObject(ai);}
  }else throw new Exception("Invalid job operation");
  return new {ok=true};
 }
 static string SafeTitle(string s){return Regex.Replace(s??"",@"[\p{C}\u2028\u2029]"," ").Trim();}
 static void Test(){
  string temp=Directory.CreateDirectory(Path.Combine(Path.GetTempPath(),Guid.NewGuid().ToString("N"))).FullName;
  Job j=new Job();j.root=temp;
  try{
   j.Handle(new Request{op="init",company="Sample",number="12345",label="Sample"});
   foreach(string data in new[]{"YQ==","YQ==","Yg=="}){
    j.Handle(new Request{op="begin",name="test.jpg",size=1});
    j.Handle(new Request{op="chunk",data=data});
    j.Handle(new Request{op="end"});
   }
   if(Directory.GetFiles(j.files).Length!=2||File.ReadAllText(Path.Combine(j.files,"test.jpg"))!="a"||
     File.ReadAllText(Path.Combine(j.files,"test (2).jpg"))!="b")throw new Exception("File handling check failed.");
   Console.WriteLine("Temporary folder test passed.");
  }finally{j.Clear();Directory.Delete(temp,true);}
 }
 [STAThread] static void Main(string[] args){
  if(args.Length==1&&args[0]=="--test"){Test();return;}
  var job=new Job();
  var input=new BinaryReader(Console.OpenStandardInput());
  var output=new BinaryWriter(Console.OpenStandardOutput());
  try{
   while(true){
    int n=input.ReadInt32();if(n<=0||n>1048576)return;
    var b=input.ReadBytes(n);if(b.Length!=n)return;
    object reply;
    try{reply=job.Handle(json.Deserialize<Request>(Encoding.UTF8.GetString(b)));}
    catch(Exception e){job.Clear();reply=new {error=e.Message};}
    var data=Encoding.UTF8.GetBytes(json.Serialize(reply));
    output.Write(data.Length);output.Write(data);output.Flush();
   }
  }catch(IOException){}finally{job.Clear();}
 }
}
