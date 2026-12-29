"""Build or verify DeSignForge's local CEP package. Requires cryptography>=42 and lxml.

The self-signed certificate identifies this build only. Verification checks the
exact RC3 XML profile, repository sources and installer pin, not publisher trust.
"""
import argparse
from base64 import b64decode, b64encode
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from lxml import etree as xml

ROOT = Path(__file__).resolve().parents[1]
PACKAGE = ROOT / "DeSignForge.zxp"
INSTALL = ROOT / "Install Panel.ps1"
PIN = re.compile(rb"(?<=\.Hash -ne ')[0-9a-fA-F]{64}(?=')")
FILES = ("CSXS/manifest.xml", "ProofPress.jsx", "Tall-2027.png", "Wide-2027.png",
         "host.jsx", "index.html", "panel.js", "CreateBanner.jsx")
SIGNATURE = "META-INF/signatures.xml"
DS = "http://www.w3.org/2000/09/xmldsig#"
C14N = "http://www.w3.org/TR/2001/REC-xml-c14n-20010315"
DIGEST = "http://www.w3.org/2001/04/xmlenc#sha256"


def sources():
    files = {"mimetype": b"application/vnd.adobe.air-ucf-package+zip"}
    for name in FILES:
        source = "Create Banner.jsx" if name == "CreateBanner.jsx" else Path(name).name
        files[name] = (ROOT / source).read_bytes()
    return files


def digest(data):
    return b64encode(sha256(data).digest()).decode("ascii")


def canonical(element):
    # Bring the inherited XMLDSig namespace onto the root of the subtree.
    standalone = xml.fromstring(xml.tostring(element, with_tail=False))
    return xml.tostring(standalone, method="c14n")


def signature_xml(files, cert, sign):
    # Only fixed package names and base64 data are interpolated.
    refs = "".join(f'<Reference URI="{name}"><DigestMethod Algorithm="{DIGEST}"/>'
                   f'<DigestValue>{digest(data)}</DigestValue></Reference>'
                   for name, data in files.items())
    doc = xml.fromstring(f'''<signatures>
<Signature xmlns="{DS}" Id="PackageSignature">
<SignedInfo>
<CanonicalizationMethod Algorithm="{C14N}"/>
<SignatureMethod Algorithm="{DS}rsa-sha1"/>
<Reference Type="{DS}Manifest" URI="#PackageContents">
<Transforms>
<Transform Algorithm="{C14N}"/>
</Transforms>
<DigestMethod Algorithm="{DIGEST}"/>
<DigestValue/>
</Reference>
</SignedInfo>
<SignatureValue Id="PackageSignatureValue"/>

<KeyInfo>
<X509Data>
<X509Certificate/>
</X509Data>
</KeyInfo>
<Object>
<Manifest Id="PackageContents">
{refs}</Manifest>
</Object>
</Signature>
</signatures>''')
    info = doc.find(".//{*}SignedInfo")
    info.find(".//{*}DigestValue").text = digest(canonical(doc.find(".//{*}Manifest")))
    doc.find(".//{*}SignatureValue").text = b64encode(sign(canonical(info))).decode("ascii")
    doc.find(".//{*}X509Certificate").text = b64encode(cert).decode("ascii")
    return xml.tostring(doc)


def build(files):
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    name = x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME, "DeSignForge Studio Local Build")])
    now = datetime.now(timezone.utc)
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name)
            .public_key(key.public_key()).serial_number(x509.random_serial_number())
            .not_valid_before(now - timedelta(days=1)).not_valid_after(now + timedelta(days=1825))
            .sign(key, hashes.SHA256()).public_bytes(serialization.Encoding.DER))
    # RC3's legacy UCF profile uses RSA-SHA1 only for the SignedInfo envelope.
    def sign(info):
        return key.sign(info, padding.PKCS1v15(), hashes.SHA1())
    buf = BytesIO()
    with ZipFile(buf, "w", ZIP_DEFLATED) as archive:
        for name, data in files.items():
            archive.writestr(name, data, ZIP_STORED if name == "mimetype" else ZIP_DEFLATED)
        archive.writestr(SIGNATURE, signature_xml(files, cert, sign))
    return buf.getvalue()


def verify(data, files):
    with ZipFile(BytesIO(data)) as archive:
        if archive.namelist() != [*files, SIGNATURE] or archive.getinfo("mimetype").compress_type != ZIP_STORED:
            raise ValueError("Unexpected ZXP contents or mimetype layout")
        for name, expected in files.items():
            if archive.read(name) != expected:
                raise ValueError("Panel differs from source: " + name)
        raw = archive.read(SIGNATURE)
    doc = xml.fromstring(raw, xml.XMLParser(resolve_entities=False, no_network=True))
    cert_der = b64decode(doc.findtext(".//{*}X509Certificate"), validate=True)
    signature = b64decode(doc.findtext(".//{*}SignatureValue"), validate=True)
    cert = x509.load_der_x509_certificate(cert_der)
    cert.verify_directly_issued_by(cert)
    if not cert.not_valid_before_utc <= datetime.now(timezone.utc) <= cert.not_valid_after_utc:
        raise ValueError("Panel certificate is outside its validity period")
    def check(info):
        cert.public_key().verify(signature, info, padding.PKCS1v15(), hashes.SHA1())
        return signature
    # Allow exactly the expected structure, references, algorithms and digest values.
    if raw != signature_xml(files, cert_der, check):
        raise ValueError("Unexpected signature XML or manifest digest")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("action", choices=("build", "verify"))
    rebuilding = cli.parse_args().action == "build"
    files = sources()
    data = build(files) if rebuilding else PACKAGE.read_bytes()
    verify(data, files)
    pin = sha256(data).hexdigest().upper()
    installer = INSTALL.read_bytes()
    updated, count = PIN.subn(pin.encode("ascii"), installer)
    if count != 1:
        raise ValueError("Expected exactly one installer hash")
    if rebuilding:
        with TemporaryDirectory(dir=ROOT) as tmp:
            package, script = Path(tmp) / PACKAGE.name, Path(tmp) / INSTALL.name
            package.write_bytes(data)
            script.write_bytes(updated)
            package.replace(PACKAGE)
            script.replace(INSTALL)
    elif updated != installer:
        raise ValueError("Installer hash differs from DeSignForge.zxp")
    print("Verified panel sources, signature and installer SHA256", pin)


if __name__ == "__main__":
    main()
