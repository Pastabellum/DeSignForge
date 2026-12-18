"""One page per run. PDFium is used only for preview, never for print output."""
import os,sys,math,struct,shutil,tempfile
from pathlib import Path
from pypdf import PdfReader,PdfWriter
from pypdf.generic import NameObject,RectangleObject

def geometry(p):
    m,c=p.mediabox,p.cropbox
    x,y=max(float(m.left),float(c.left)),max(float(m.bottom),float(c.bottom))
    w,h=min(float(m.right),float(c.right))-x,min(float(m.top),float(c.top))-y
    rot=int(p.rotation)%360
    if rot not in (0,90,180,270) or min(w,h)<=0: raise ValueError("Unsupported page geometry")
    unit=float(p.user_unit)
    if not math.isfinite(unit) or unit<=0:raise ValueError("Invalid PDF scale")
    W,H=(h,w) if rot%180 else (w,h)
    def point(a,b):
        u,v={0:(a,h-b),90:(b,a),180:(w-a,b),270:(w-b,h-a)}[rot]
        return x+u,y+v
    return W,H,unit,point

def preview(src,i,target):
    import pypdfium2 as pdfium
    doc=pdfium.PdfDocument(str(src))
    page=doc[i]
    scale=min(3,1500/max(page.get_size()))
    bm=page.render(scale=scale,draw_annots=False,force_bitmap_format=pdfium.raw.FPDFBitmap_BGR)
    width,height=bm.width,bm.height
    row=width*3
    padding=b'\0'*(-row%4)
    size=(row+len(padding))*height
    data=bytes(bm.buffer)
    with open(target,'wb') as f:
        f.write(struct.pack('<2sIHHIIiiHHIIiiII',b'BM',54+size,0,0,54,40,width,-height,1,24,0,size,0,0,0,0))
        for k in range(height):f.write(data[k*bm.stride:k*bm.stride+row]+padding)
    bm.close();page.close();doc.close()

def export(reader,p,axis,scale,limit,overlap,cuts,dest):
    W,H,unit,xy=geometry(p)
    span=(W if axis=='X' else H)*scale*unit/72
    if axis not in ('X','Y') or not 1<=len(cuts)<=99 or min(scale,limit,overlap)<=0 or not all(map(math.isfinite,[scale,limit,overlap,*cuts])):raise ValueError("Check the panel settings.")
    marks=[0]+cuts+[span]
    ranges=[]
    for i,(start,end) in enumerate(zip(marks,marks[1:])):
        a=start-(overlap/2 if i else 0)
        b=end+(overlap/2 if i<len(cuts) else 0)
        if end-start<=overlap or b-a>limit+1e-6:raise ValueError("Panel too narrow or over the printable width.")
        u,v=a*72/unit/scale,b*72/unit/scale
        pt,qt=(xy(u,0),xy(v,H)) if axis=='X' else (xy(0,u),xy(W,v))
        box=[min(pt[0],qt[0]),min(pt[1],qt[1]),max(pt[0],qt[0]),max(pt[1],qt[1])]
        ranges.append((a,b,box))
    root=reader.root_object
    if root.get('/AcroForm') or root.get('/Perms') or p.get('/Annots'):raise ValueError("Export a flat print PDF without signatures, form fields or annotations first.")
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        folder=Path(tmp)/'panels';folder.mkdir()
        notes=['Panel\tStart (in)\tEnd (in)\tAcross roll (in)\tLength (in)\tRIP scale (%)']
        for j,(a,b,box) in enumerate(ranges,1):
            writer=PdfWriter()
            writer.pdf_header=reader.pdf_header
            piece=writer.add_page(p,excluded_keys=('/PieceInfo','/Metadata','/AA','/Thumb','/VP'))
            for key in ('/OutputIntents','/OCProperties'):
                if key in root:writer.root_object[NameObject(key)]=root[key].clone(writer)
            for key in ('/MediaBox','/CropBox','/TrimBox','/BleedBox','/ArtBox'):
                piece[NameObject(key)]=RectangleObject(box)
            name='Panel-%02d-of-%02d.pdf'%(j,len(ranges))
            path=folder/name
            writer.write(path)
            writer.close()
            with path.open('rb') as fh:
                check=PdfReader(fh)
                x,y,un,_=geometry(check.pages[0])
                if abs((x if axis=='X' else y)*un*scale/72-(b-a))>.0001:raise ValueError("Output verification failed")
            length=(H if axis=='X' else W)*unit*scale/72
            notes.append(f'{name}\t{a:.5f}\t{b:.5f}\t{b-a:.5f}\t{length:.5f}\t{scale*100:g}')
        (folder/'Dimensions.tsv').write_text('\n'.join(notes),encoding='utf-8')
        if dest.exists():raise FileExistsError("Choose a new folder name")
        folder.rename(dest)

def main(args):
    cmd,src,index,target,*args=args
    src=Path(src);target=Path(target);i=int(index)
    reader=PdfReader(src)
    if reader.is_encrypted:raise ValueError("Please supply an unlocked print PDF.")
    p=reader.pages[i];w,h,u,_=geometry(p)
    stamp=str(src.stat().st_mtime_ns)+'_'+str(src.stat().st_size)
    if cmd=='preview':
        preview(src,i,target)
        print(w*u/72,h*u/72,len(reader.pages),stamp)
    else:
        if args[0]!=stamp:raise ValueError("Source changed. Reopen the PDF.")
        export(reader,p,args[1],float(args[2]),float(args[3]),float(args[4]),list(map(float,args[5:])),target)
if __name__=='__main__':
    try:main(sys.argv[1:])
    except Exception as ex:print(str(ex)[:280]);sys.exit(1)
