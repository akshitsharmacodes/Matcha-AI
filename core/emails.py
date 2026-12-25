from django.core.mail import EmailMultiAlternatives
from django.utils.html import escape

SIGN_OFF = 'The Matcha team'


def send_email(subject, heading, paragraphs, to=(), bcc=(), link=None):
    """Sends one email as text and HTML. `link` is (label, url). Raises if the mail server refuses it."""
    text = '\n\n'.join([heading, *paragraphs, *([f'{link[0]}: {link[1]}'] if link else []), SIGN_OFF])

    # Names and job titles come from users, so everything is escaped.
    body = ''.join(f'<p style="margin:0 0 16px">{escape(p)}</p>' for p in paragraphs)
    if link:
        body += (
            f'<p style="margin:24px 0"><a href="{escape(link[1])}" style="display:inline-block;background:#1f3d2b;color:#ffffff;'
            f'padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:600">{escape(link[0])}</a></p>'
        )
    html = (
        '<div style="background:#eef3e6;padding:32px 16px;font-family:Archivo,Helvetica,Arial,sans-serif;color:#16211b">'
        '<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:8px;padding:32px;font-size:16px;line-height:1.55">'
        '<p style="margin:0 0 24px;font-size:18px;font-weight:700"><span style="background:#cfe88a;padding:0 2px">match</span>a</p>'
        f'<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25">{escape(heading)}</h1>{body}'
        f'<p style="margin:24px 0 0;color:#56635b">{SIGN_OFF}</p></div></div>'
    )
    message = EmailMultiAlternatives(' '.join(subject.split()), text, to=list(to), bcc=list(bcc))
    message.attach_alternative(html, 'text/html')
    message.send()
