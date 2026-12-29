"""Export static PDF layers from the shop's PDF-compatible 2027 Illustrator files."""
from pathlib import Path
import sys
import pymupdf

ROOT = Path(__file__).resolve().parents[1]
STATIC = {'Frame and rules', 'Brand', 'Header labels', 'Approval banner',
          'Production labels', 'Approval terms'}
DYNAMIC = {'Job fields', 'Product title', 'Dimensions', 'Production fields'}

def render(source, dims, artwork):
    with pymupdf.open('pdf', source.read_bytes()) as doc:
        if len(doc) != 1 or tuple(doc[0].rect) != (0, 0, *dims):
            raise ValueError(f'Unexpected artboard in {source.name}')
        layers = doc.layer_ui_configs()
        if {c['text'] for c in layers} != STATIC | DYNAMIC | {artwork}:
            raise ValueError(f'Check Illustrator layers in {source.name}')
        for layer in layers:
            doc.set_layer_ui_config(layer['number'], action=0 if layer['text'] in STATIC else 2)
        if {c['text'] for c in doc.layer_ui_configs() if c['on']} != STATIC:
            raise ValueError('Incorrect production layer visibility')
        # The static header includes both staff labels. Only names are live.
        return doc[0].get_pixmap(dpi=288, alpha=False).tobytes('png')

if __name__ == '__main__':
    source = Path(sys.argv[1])
    wide = render(source / '2027 Horizontal Proof.ai', (792, 612), 'Artwork')
    tall = render(source / '2027 Vertical Proof.ai', (612, 792), 'Sample artwork')
    (ROOT / 'Wide-2027.png').write_bytes(wide)
    (ROOT / 'Tall-2027.png').write_bytes(tall)
