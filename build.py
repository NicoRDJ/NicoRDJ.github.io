#!/usr/bin/env python3
"""Builds index.html and copies the live demos.  Edit the lists below, then: python3 build.py"""
import html, pathlib, subprocess, shutil

ROOT = pathlib.Path(__file__).resolve().parent
DEMOS = ROOT.parent / 'portfolio-demos'
SITE = 'https://nicordj.github.io/'
FREELANCER = 'https://www.freelancer.com/u/nicolasRDJ'
GITHUB = 'https://github.com/NicoRDJ'
PLAY = 'https://playground.wordpress.net/?blueprint-url=' + SITE + 'wp/'

# Folders served live: name in media/ -> folder in portfolio-demos/
LIVE = {'aurora': 'aurora-headphones-3d', 'meridian': 'meridian-watch-3d', 'casa': 'casa-nube-3d-tour', 'orbit': 'orbit-saas-landing',
        'brasa': 'brasa-digital-menu', 'pulse': 'pulse-sales-dashboard', 'cumbre': 'cumbre-faq-assistant'}

def t(es, en):
    """One string in both languages; CSS shows the one that matches <html lang>."""
    return f'<span lang="es">{es}</span><span lang="en">{en}</span>'

CLIENTS = [
    ('ponlounge', 'PON Lounge', 'https://ponlounge.com/',
     'Sitio para un lounge VIP en Medellín, con carta, eventos y reservas, en español e inglés.',
     'Website for a VIP lounge in Medellín with menu, events and booking, in Spanish and English.', 'Next.js · TypeScript · Tailwind'),
    ('barreneche', 'Barreneche Abogado', 'https://barrenecheabogados.com/',
     'Sitio para un abogado penalista, con identidad propia y contacto directo por WhatsApp.',
     'Website for a criminal defense lawyer, with its own identity and direct WhatsApp contact.', 'HTML · CSS · JavaScript'),
]

# id, name, group, es, en, stack
DEMO_LIST = [
    ('aurora', 'Aurora', '3d', 'Audífonos en 3D: color, vista despiezada, giro 360° y demo de sonido.', '3D headphones: colours, exploded view, 360° spin and a sound demo.', 'Blender · JavaScript'),
    ('meridian', 'Meridian', '3d', 'Reloj configurable en 3D, con vista despiezada y hora real.', '3D watch configurator with exploded view and live time.', 'Blender · JavaScript'),
    ('casa', 'Casa Nube', '3d', 'Recorrido 360° de un apartamento, de día y de noche, con plano.', '360° apartment tour, day and night, with floor plan.', 'Blender · WebGL'),
    ('tostado', 'Tostado', 'tienda', 'Tema WooCommerce para una tostadora de café.', 'WooCommerce theme for a coffee roaster.', 'WordPress · PHP'),
    ('plugin', 'WhatsApp Orders', 'tienda', 'Plugin de WooCommerce que manda el pedido a WhatsApp.', 'WooCommerce plugin that sends the order to WhatsApp.', 'PHP · WooCommerce'),
    ('marea', 'Marea', 'tienda', 'Tema Shopify para cuidado de la piel, con rutina de día y de noche.', 'Shopify theme for skincare, with a day and night routine.', 'Liquid · Blender'),
    ('calle', 'Calle 45', 'tienda', 'Ficha de producto Shopify para ropa urbana, con colores y guía de talla.', 'Shopify product page for streetwear, with colours and size finder.', 'Liquid · Blender'),
    ('orbit', 'Orbit', 'app', 'Landing de software con el producto funcionando dentro de la página.', 'Software landing page with the product working inside it.', 'JavaScript · Blender'),
    ('pulse', 'Pulse', 'app', 'Panel de ventas con pedidos, productos, clientes y exportación.', 'Sales dashboard with orders, products, customers and export.', 'JavaScript · SVG'),
    ('cumbre', 'Cumbre', 'app', 'Chat que responde desde tus preguntas frecuentes y muestra la fuente.', 'Chat that answers from your own FAQ and shows the source.', 'JavaScript · BM25'),
    ('navaja', 'Navaja', 'app', 'Reservas para barbería, con agenda y panel del local.', 'Barbershop booking with a calendar and owner panel.', 'Python · Flask · SQLite'),
    ('brasa', 'Brasa', 'app', 'Menú QR con fotos, filtros y pedido por WhatsApp.', 'QR menu with photos, filters and WhatsApp ordering.', 'JavaScript'),
]
CODE = {**{k: v for k, v in LIVE.items()}, 'tostado': 'tostado-woocommerce-theme', 'plugin': 'whatsapp-order-woocommerce-plugin',
        'marea': 'marea-skincare-shopify-theme', 'calle': 'calle45-streetwear-shopify-theme', 'navaja': 'navaja-barber-booking-flask'}

LAB = [
    ('jarvis', 'J.A.R.V.I.S.', 'Asistente de voz bilingüe para macOS que conversa y ejecuta tareas.', 'Bilingual voice assistant for macOS that talks and gets things done.', None),
    ('thyroid', 'ThyroidAI', 'Prototipo (en coautoría) de apoyo a la lectura de ecografías de tiroides. Solo investigación.', 'Co-authored prototype to support thyroid ultrasound reading. Research only.', None),
    ('turing', 'CNN + Turing', 'Estudio teórico sobre lo que pueden computar las redes convolucionales.', 'Theoretical study of what convolutional networks can compute.', None),
    ('marketplace', 'Marketplace API', 'Backend de venta de licencias, evolucionado en el curso de arquitectura.', 'License marketplace backend, evolved through a software architecture course.', f'{GITHUB}/ing-software-EAFIT'),
    ('ai', 'Applied AI', 'Cuadernos de búsqueda, aprendizaje por refuerzo, visión y RAG.', 'Notebooks on search, reinforcement learning, vision and RAG.', f'{GITHUB}/Clase-Inteligencia-artificial-EAFIT'),
    ('pulso', 'Pulso Veterinaria', 'Sitio conceptual para una clínica veterinaria, con agenda de citas.', 'Concept website for a vet clinic, with appointment booking.', None),
]

# object, x%, y%, width%, depth, label
OBJECTS = [('aurora', 52, 4, 24, 3, 'Aurora'), ('meridian', 74, 16, 26, 2, 'Meridian'), ('marea', 45, 46, 14, 4, 'Marea'), ('calle', 60, 50, 22, 2, 'Calle 45'),
           ('tostado', 82, 55, 17, 3, 'Tostado'), ('pulse', 37, 70, 11, 5, 'Pulse'), ('cumbre', 88, 2, 9, 5, 'Cumbre'), ('navaja', 76, 76, 14, 4, 'Navaja')]

def link(href, es, en, kind=''):
    return f'<a class="act {kind}" href="{href}" target="_blank" rel="noopener">{t(es, en)}</a>'

def demo_card(d):
    key, name, group, es, en, stack = d
    acts = []
    if key in LIVE: acts.append(link(f'demos/{key}/', 'Probar en vivo', 'Try it live', 'main'))
    if key == 'tostado': acts.append(link(PLAY + 'tostado.json', 'Probar la tienda', 'Try the store', 'main'))
    if key == 'plugin': acts.append(link(PLAY + 'chat-order.json', 'Probar el plugin', 'Try the plugin', 'main'))
    video = f'<button type="button" class="act{"" if acts else " main"}" data-video="media/{key}.mp4" data-title="{name}">{t("Ver video", "Watch video")}</button>'
    acts.append(video)
    acts.append(link(f'{GITHUB}/{CODE[key]}', 'Código', 'Code'))
    return f'''<article class="card" id="{key}" data-group="{group}">
  <button type="button" class="shot" data-video="media/{key}.mp4" data-title="{name}" aria-label="{name}: video"><img src="media/{key}.webp" alt="{name}" width="960" height="720" loading="lazy"><video muted loop playsinline preload="none"></video></button>
  <div class="body"><h3>{name}</h3><p>{t(es, en)}</p><small>{stack}</small><div class="acts">{"".join(acts)}</div></div>
</article>'''

def client_card(c):
    key, name, url, es, en, stack = c
    return f'''<article class="client" id="{key}">
  <a class="shot" href="{url}" target="_blank" rel="noopener"><img src="media/{key}.webp" alt="{name}" width="960" height="600" loading="lazy"></a>
  <div class="body"><h3>{name}</h3><p>{t(es, en)}</p><small>{stack}</small><div class="acts">{link(url, "Visitar el sitio", "Visit the site", "main")}</div></div>
</article>'''

def lab_row(x):
    key, name, es, en, url = x
    more = link(url, 'Código', 'Code') if url else ''
    return f'<li><img src="media/{key}.webp" alt="" width="960" height="600" loading="lazy"><div><h3>{name}</h3><p>{t(es, en)}</p></div>{more}</li>'

SKILLS = ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Next.js', 'Python', 'Django', 'Flask', 'PHP', 'WordPress', 'WooCommerce', 'Shopify Liquid', 'Blender', 'SQL', 'Docker', 'AI / RAG']

def page():
    objects = ''.join(f'<a class="obj" href="#{k}" style="--x:{x};--y:{y};--w:{w};--d:{d}"><img src="media/obj-{k}.webp" alt="{label}"><span>{label}</span></a>' for k, x, y, w, d, label in OBJECTS)
    title = 'Nicolás Rodríguez · Web, stores, 3D, apps and AI'
    desc = 'Got something to sell? Websites, online stores, 3D, apps and AI by one developer in Medellín.'
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta property="og:type" content="website"><meta property="og:url" content="{SITE}"><meta property="og:title" content="{title}"><meta property="og:description" content="{desc}">
<meta property="og:image" content="{SITE}media/og.jpg?v=2"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' rx='24' fill='%232231c9'/%3E%3Ctext x='50' y='72' font-family='Arial' font-size='64' font-weight='900' fill='%23ffd23f' text-anchor='middle'%3EN%3C/text%3E%3C/svg%3E">
<link href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;500;700;900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="style.css">
<script>
  const lang = new URLSearchParams(location.search).get('lang') || (navigator.language.startsWith('es') ? 'es' : 'en');
  document.documentElement.lang = lang === 'es' ? 'es' : 'en';
</script>
</head>
<body>
<header class="top">
  <a class="who" href="#">Nicolás Rodríguez</a>
  <nav><a href="#clients">{t("Clientes", "Clients")}</a><a href="#demos">Demos</a><a href="#lab">{t("Ingeniería", "Engineering")}</a><a href="#contact">{t("Contacto", "Contact")}</a></nav>
  <button type="button" id="lang" aria-label="Cambiar idioma / Switch language">{t("EN", "ES")}</button>
</header>

<section class="hero">
  <div class="intro">
    <h1>{t("¿Tienes algo que vender? Yo construyo <em>lo que hace que te lo compren.</em>", "Got something to sell? I build <em>what makes people buy it.</em>")}</h1>
    <p>{t("Webs que enganchan, tiendas que cobran, productos en 3D que dan ganas de tocar, apps que hacen el trabajo pesado e IA que responde mientras duermes. <strong>No contratas cinco personas: me contratas a mí.</strong>", "Websites that hook, stores that get you paid, 3D products people want to grab, apps that do the heavy lifting and AI that answers while you sleep. <strong>You do not need five people. You need me.</strong>")}</p>
    <div class="cta"><a class="btn" href="#demos">{t("Mira de lo que soy capaz", "See what I can do")}</a><a class="btn ghost" href="{FREELANCER}" target="_blank" rel="noopener">{t("Quiero el mío", "I want mine")}</a></div>
  </div>
  <div class="table" aria-label="Projects">{objects}</div>
</section>

<main>
  <section id="clients">
    <h2>{t("En línea, para clientes", "Live, for clients")}</h2>
    <div class="clients">{"".join(map(client_card, CLIENTS))}</div>
  </section>

  <section id="demos">
    <h2>{t("Lo que puedo construirte", "What I can build for you")}</h2>
    <p class="lead">{t("Proyectos conceptuales: las marcas son ficticias, lo que ves funciona.", "Concept projects: the brands are fictional, what you see works.")}</p>
    <div class="filters" role="group" aria-label="Filter">
      <button type="button" data-filter="all" aria-pressed="true">{t("Todo", "All")}</button>
      <button type="button" data-filter="3d" aria-pressed="false">3D</button>
      <button type="button" data-filter="tienda" aria-pressed="false">{t("Tiendas", "Stores")}</button>
      <button type="button" data-filter="app" aria-pressed="false">{t("Apps y páginas", "Apps and pages")}</button>
    </div>
    <div class="grid">{"".join(map(demo_card, DEMO_LIST))}</div>
  </section>

  <section id="lab">
    <h2>{t("Ingeniería e investigación", "Engineering and research")}</h2>
    <ul class="lab">{"".join(map(lab_row, LAB))}</ul>
  </section>

  <section id="about" class="about">
    <h2>{t("Quién está detrás", "Who is behind it")}</h2>
    <p>{t("Soy Nicolás Rodríguez, estudiante de Ingeniería de Sistemas en EAFIT desde 2024. Diseño, programo y pruebo cada proyecto de principio a fin.", "I am Nicolás Rodríguez, a computer science student at EAFIT since 2024. I design, build and test every project end to end.")}</p>
    <ul class="skills">{"".join(f"<li>{s}</li>" for s in SKILLS)}</ul>
  </section>
</main>

<footer id="contact">
  <h2>{t("¿Qué necesita tu negocio?", "What does your business need?")}</h2>
  <p>{t("Cuéntamelo y te digo cómo lo resolvería.", "Tell me and I will tell you how I would solve it.")}</p>
  <div class="cta"><a class="btn" href="{FREELANCER}" target="_blank" rel="noopener">{t("Escríbeme en Freelancer", "Message me on Freelancer")}</a><a class="btn ghost" href="{GITHUB}" target="_blank" rel="noopener">GitHub</a></div>
</footer>

<dialog id="player" aria-label="Video"><div><strong id="player-title"></strong><button type="button" id="close" aria-label="Cerrar / Close">×</button></div><video controls muted playsinline></video></dialog>
<script src="app.js"></script>
</body>
</html>
'''

def copy_demos():
    for key, folder in LIVE.items():
        source, target = DEMOS / folder, ROOT / 'demos' / key
        if not source.exists():
            print('skipped (not found):', folder)
            continue
        shutil.rmtree(target, ignore_errors=True)
        files = subprocess.run(['git', '-C', str(source), 'ls-files', '-z'], capture_output=True, check=True).stdout.decode().split('\0')
        for name in filter(None, files):
            if name.split('/')[0] in ('tools', 'tests', 'docs', 'README.md', 'LICENSE', '.gitignore'):
                continue
            (target / name).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source / name, target / name)

if __name__ == '__main__':
    copy_demos()
    (ROOT / 'index.html').write_text(page(), encoding='utf-8')
    print('built')
