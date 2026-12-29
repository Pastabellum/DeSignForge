using System;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Automation;
using Path = System.IO.Path;

partial class Library {
    // A key describes a UI role, never a production or document color.
    static readonly string[] ThemeNames = { "Forge", "Light", "Dark", "Classic" };
    static readonly string[] BrushNames = {
        "Workspace","Surface","Ink","Muted","Line","Canvas","Accent","Soft","Link",
        "Rail","RailText","RailMuted","RailActive","RailLine","RailMark","Positive","Danger"
    };
    static readonly string[][] Palettes = {
        new[] { "#F4F4F5","#FFFFFF","#1B1B1F","#5D5E67","#DADADF","#E8E8EB","#C51E24","#FDEEEE","#A7151C",
                "#19191C","#FAFAFB","#B6B6BE","#363639","#38383E","#FF5559","#166443","#AA271C" },
        new[] { "#F7F8FA","#FFFFFF","#232428","#565964","#D6D8DE","#E9ECF0","#B91C23","#FFEEEE","#A31720",
                "#FFFFFF","#212124","#585964","#FDEBED","#E2E2E6","#C41F26","#126444","#AA241C" },
        new[] { "#19191C","#252529","#F7F7F9","#BDBDC6","#49494F","#343439","#CD2029","#47272C","#FF9297",
                "#121214","#FFFFFF","#B5B5BD","#323236","#323237","#FF575C","#78DAAE","#FF9A8B" },
        new[] { "#F2F4F7","#FFFFFF","#172634","#506677","#CED8E0","#DFE8EE","#007561","#D9F4EC","#006657",
                "#142638","#FFFFFF","#B5CEDA","#26546A","#30495D","#73E0BE","#116544","#AC263E" }
    };

    static SolidColorBrush ThemeBrush(string name) {
        return (SolidColorBrush)Application.Current.Resources[name];
    }

    event Action ThemeChanged;

    void ApplyTheme(int index) {
        var resources=Application.Current.Resources;
        for (int i=0;i<BrushNames.Length;i++) {
            string name=BrushNames[i];
            var color=(Color)ColorConverter.ConvertFromString(Palettes[index][i]);
            var brush=resources[name] as SolidColorBrush;
            // WPF can seal application resources. Replace sealed brushes and refresh open previews.
            if (brush==null || brush.IsFrozen) resources[name]=new SolidColorBrush(color);
            else brush.Color=color;
        }
        if (ThemeChanged!=null) ThemeChanged();
    }

    static Button Primary(Button button) {
        button.SetResourceReference(FrameworkElement.StyleProperty,"PrimaryButton");
        return button;
    }

    int LoadAppearance() {
        int index=0;
        if(!testing) {
            try { index=Math.Max(0,Array.IndexOf(ThemeNames,read("theme").FirstOrDefault())); }
            catch(IOException) { }
            catch(UnauthorizedAccessException) { }
        }
        using(var source=typeof(Library).Assembly.GetManifestResourceStream("Themes.xaml"))
            Application.Current.Resources=(ResourceDictionary)XamlReader.Load(source);
        ApplyTheme(index);
        return index;
    }

    void Appearance(int index) {
        var picker=UI<ComboBox>("Theme");
        picker.ItemsSource=ThemeNames;
        picker.SelectedIndex=index;
        picker.SelectionChanged+=(s,e)=>{
            if(picker.SelectedIndex<0)return;
            ApplyTheme(picker.SelectedIndex);
            if(!testing)Safe(()=>save("theme",new[]{ThemeNames[picker.SelectedIndex]}));
        };
        var logo=UI<Image>("Brand");
        try {
            using(var icon=File.OpenRead(Path.Combine(root,"DeSignForge.ico"))) {
                var frames=new IconBitmapDecoder(icon,BitmapCreateOptions.PreservePixelFormat,BitmapCacheOption.OnLoad).Frames;
                logo.Source=frames.OrderBy(f=>Math.Abs(f.PixelWidth-64)).First();
            }
        } catch (Exception) { logo.Visibility=Visibility.Collapsed; }
    }

    // All categories use the same navigation, including templates and favorites.
    static readonly string[] CategoryIcons = {
        "M2,2 H7 V7 H2 Z M11,2 H16 V7 H11 Z M2,11 H7 V16 H2 Z M11,11 H16 V16 H11 Z",
        "M9,1 L11.6,6.3 17,7 13,11 14,16.5 9,13.9 4,16.5 5,11 1,7 6.4,6.3 Z",
        "M2,7 L7,2 M2,12 L12,2 M3,16 L16,3 M8,16 L16,8 M13,16 L16,13",
        "M6,10 L13.5,2.5 Q16.5,0 16,4 L9,12 M6,10 C2,10 4,14 1.5,15.5 Q8,17 9,12 Z",
        "M9,1 L16,5 V13 L9,17 2,13 V5 Z M2,5 L9,9 16,5 M9,9 V17",
        "M1,6 L9,2 17,6 9,10 Z M1,9 L9,13 17,9 M1,12 L9,16 17,12",
        "M3,1.5 H11 L15,5.5 V16.5 H3 Z M11,1.5 V5.5 H15 M6,9 H12 M6,12 H11",
        "M1.5,5 V14.5 H16.5 V4 H9 L7,2 H1.5 Z M1.5,6 H16.5",
        "M1.5,2.5 H16.5 V15.5 H1.5 Z M2,13 L6,9 9,12 13,7 16,11 M5,5.5 H6"
    };
    void MakeNavigation() {
        foreach (int index in new[]{0,1,7,4,2,3,5,6,8}) {
            var row=new StackPanel{Orientation=Orientation.Horizontal};
            var icon=new System.Windows.Shapes.Path{Data=Geometry.Parse(CategoryIcons[index]),Width=18,Height=18,
                StrokeThickness=1.35,StrokeLineJoin=PenLineJoin.Round,VerticalAlignment=VerticalAlignment.Center};
            icon.SetResourceReference(System.Windows.Shapes.Shape.StrokeProperty,"RailText");
            row.Children.Add(icon);
            row.Children.Add(new TextBlock{Text=groups[index],Margin=new Thickness(11,0,0,0),VerticalAlignment=VerticalAlignment.Center});
            var nav=new Button{Content=row,Tag=index};
            AutomationProperties.SetName(nav,groups[index]);
            nav.SetResourceReference(FrameworkElement.StyleProperty,"NavigationButton");
            nav.Click+=(sender,evt)=>{if(category!=index)SwitchView(index);};
            UI<StackPanel>("Nav").Children.Add(nav);
        }
    }

    // Distribute leftover space over the columns without rebuilding the grid on resize.
    void FitCards() {
        var cards=UI<WrapPanel>("Cards");
        double width=cards.ActualWidth;
        if(width<100)return;
        int columns=Math.Max(1,(int)((width+10)/164));
        double itemWidth=Math.Floor(width/columns)-10;
        foreach(var card in cards.Children.OfType<Button>())card.Width=itemWidth;
        Schedule();
    }
}
