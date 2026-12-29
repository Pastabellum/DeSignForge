"""Portable checks for shared Studio resources. Native WPF smoke test uses Studio --test."""
import re
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[1]
def read(name):
    return (ROOT/name).read_text('utf-8-sig')

def array(name):
    fields=read('Appearance.cs').split(name+' = {',1)[1].split('};',1)[0]
    return re.findall(r'"([^"]+)"',fields)

def lum(color):
    values=[int(color[i:i+2],16)/255 for i in (1,3,5)]
    return sum(weight*(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4)
               for weight,c in zip((.2126,.7152,.0722),values))

themes,keys,colors=map(array,['ThemeNames','BrushNames','Palettes'])
assert themes[0]=='Forge' and len(set(themes))==len(themes)
assert len(set(keys))==len(keys) and len(themes)*len(keys)==len(colors)
for i,theme in enumerate(themes):
    palette=dict(zip(keys,colors[len(keys)*i:len(keys)*(i+1)]),White='#FFFFFF')
    for fg,surfaces in {
        'White':['Accent'], 'Ink':['Workspace','Surface','Soft','Canvas'],
        'Muted':['Canvas','Surface','Workspace','Soft'], 'Link':['Workspace','Surface','Soft'],
        'RailText':['Rail','RailActive'], 'RailMuted':['Rail'], 'RailMark':['RailActive'],
        'Positive':['Surface','Workspace'], 'Danger':['Surface','Workspace']
    }.items():
        for bg in surfaces:
            a,b=sorted(lum(palette[key]) for key in (fg,bg))
            ratio=(b+.05)/(a+.05)
            assert ratio >= (3 if fg=='RailMark' else 4.5), (theme,fg,bg,ratio)

def kind(e):
    return e.tag.split('}')[-1]

styles=ET.parse(ROOT/'Themes.xaml')
definitions={e.get('{http://schemas.microsoft.com/winfx/2006/xaml}Key'):e.get('TargetType')
             for e in styles.getroot() if kind(e)=='Style'}
for file in ['Library.xaml','Themes.xaml','Split.xaml']:
    for element in ET.parse(ROOT/file).iter():
        for field,val in element.attrib.items():
            if val.startswith('{DynamicResource '):
                key=val[17:-1]
                if field=='Style':assert definitions.get(key)==kind(element),(file,key)
                else:assert key in keys,(file,key)

def check_names(window,sources,lookups):
    controls={}
    for element in ET.parse(ROOT/window).iter():
        name=element.get('Name')
        if not name:continue
        assert name not in controls, (window,name)
        controls[name]=kind(element)
    code='\n'.join(read(path) for path in sources)
    for pattern,expected in lookups:
        for name in re.findall(pattern,code):
            assert controls.get(name)==expected,(window,expected,name)
    for expected,name in re.findall(r'\b(?:UI|Get)<(\w+)>\("(\w+)"',code):
        assert controls.get(name)==expected,(window,expected,name)
    for key in re.findall(r'ThemeBrush\("(\w+)"\)',code):
        assert key in keys,key

check_names('Library.xaml',['Library.cs','Appearance.cs','Updates.cs','Transfer.cs','Banner.cs'],[
    (r'\b(?:B|On)\("(\w+)"','Button'),(r'\bInput\("(\w+)"','TextBox'),(r'\bSay\("(\w+)"','TextBlock')])
check_names('Split.xaml',['Split.cs'],[(r'\bLabel\("(\w+)"','TextBlock'),(r'\bValue\("(\w+)"','TextBox')])
print('PASS: '+', '.join(themes)+' contrast, shared styles, brush keys and WPF control names')
