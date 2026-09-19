#!/usr/bin/env python3
"""Stellar Dream rebuild — xstar88 dark design system, Chinese-primary bilingual (zh-HK default + EN toggle).
ALL original content retained. Generate index/services/commercial/theater/social with shared nav+footer.
"""
import html
import os

SITE = "/"
LOGO = "/assets/img/logo.png"

# ---------------- I18N ----------------
# key -> [zh, en]   (zh is DEFAULT / main language)
I18N = {
    # nav
    "nav_home": ["首頁", "Home"],
    "nav_about": ["關於我們", "About"],
    "nav_services": ["服務", "Services"],
    "nav_models": ["模特兒", "Models"],
    "nav_commercial": ["商業廣告", "Commercial"],
    "nav_theater": ["劇場", "Theater"],
    "nav_social": ["社交媒體", "Social Media"],
    "nav_cta": ["與我們合作", "Work with us"],
    "nav_apply": ["加入我們", "Join us"],
    # hero
    "hero_badge": ["星藝創作 · Stellar Dream Production", "星藝創作 · Stellar Dream Production"],
    "hero_h1": ["通往專業人才的<br><span class=\"accent\">星級橋樑</span>", "Your Gateway to<br><span class=\"accent\">Professional Talent</span>"],
    "hero_sub": ["香港模特兒管理及製作公司。我們將個人魅力與獨特個性轉化為品牌力量 — 銀幕、平面與社交媒體全面覆蓋。", "Hong Kong model management & production house. We turn individual charisma and unique personalities into brand power — on screen, in print, and across social media."],
    "hero_btn1": ["探索服務", "Explore Services"],
    "hero_btn2": ["認識模特兒", "Meet the Models"],
    "hero_caption": ["STELLAR DREAM · 2024年創立 · 香港", "STELLAR DREAM · EST. 2024 · HONG KONG"],
    # marquee
    "mq1": ["模特兒管理", "Model Management"],
    "mq2": ["影片製作", "Film Production"],
    "mq3": ["品牌形象", "Brand Image"],
    "mq4": ["社交媒體", "Social Media"],
    "mq5": ["商業廣告", "Commercial"],
    "mq6": ["劇場", "Theater"],
    "mq7": ["繼續拍", "Keep Rolling"],
    "mq8": ["香港", "Hong Kong"],
    # about
    "about_eyebrow": ["關於我們", "About Us"],
    "about_p1": ["Stellar Dream Production 於2024年成立，專注於模特兒管理及品牌形象提升。我們相信每個人都有潛在的魅力和夢想，並致力於通過專業的管理和創意策劃，將這些魅力轉化為品牌的力量。我們的使命是為品牌注入新活力，透過模特兒的獨特個性和形象，讓品牌與受眾建立深刻而持久的情感連結。", "Stellar Dream Production was founded in 2024, focusing on model management and brand image building. We believe everyone has hidden charm and dreams, and we work to turn that charisma into brand power through professional management and creative planning — forging deep, lasting emotional connections between brands and audiences."],
    "about_p2": ["自成立以來，我們憑藉專業的服務和創意的視角，迅速成為業界的一匹黑馬，獲得眾多品牌的認可。我們專注於打造具個性化、互動性強的品牌形象，並與多位模特兒、品牌、合作夥伴以及時尚界好友建立了緊密的合作關係。", "Since our founding, we have quickly become a rising star in the industry through professional service and creative vision. We specialise in personalised, highly interactive brand images, and have built close partnerships with models, brands, collaborators and friends across the fashion world."],
    "about_p3": ["Stellar Dream Production 名稱寓意著「星辰與夢想」，我們相信，每位模特兒和每個品牌都有如星辰般閃耀的潛力。我們致力於透過創意和專業，幫助他們在品牌形象的世界中熠熠生輝。", "The name Stellar Dream means 'stars and dreams'. We believe every model and every brand carries the potential to shine like stars — and we are here to help them glow brightly in the world of brand image."],
    # audiences
    "aud_eyebrow": ["為雙方而設", "Built for both sides"],
    "aud_h2": ["一個團隊。<span class=\"accent\">覆蓋拍攝每一環。</span>", "One team. <span class=\"accent\">Every side of the shoot.</span>"],
    "aud_sub": ["無論您是尋找合適面孔的品牌、正在發展事業的模特兒，還是需要製作團隊的製作公司 — Stellar Dream 為您連繫人才與機會。", "Whether you are a brand looking for faces, a model building a career, or a production that needs a crew — Stellar Dream connects talent with opportunity."],
    "aud_k1": ["給品牌", "FOR BRANDS"],
    "aud_h1": ["尋找合適面孔", "Find the right face"],
    "aud_p1": ["瀏覽精心挑選的模特兒及製作人才，按您的企劃進行造型與導演安排。", "Browse a curated roster of models and production talent, styled and directed to fit your campaign."],
    "aud_l1_1": ["模特兒選角及預約", "Model casting & talent booking"],
    "aud_l1_2": ["全程製作支援", "End-to-end production support"],
    "aud_l1_3": ["貼合品牌的創意指導", "On-brand creative direction"],
    "aud_k2": ["給模特兒", "FOR MODELS"],
    "aud_h2c": ["建立您的事業", "Build your career"],
    "aud_p2": ["專業形象指導、作品集拍攝，以及真實的香港品牌合作機會。", "Professional image coaching, portfolio shoots, and real opportunities with Hong Kong brands."],
    "aud_l2_1": ["個人形象及作品集發展", "Personal image & portfolio development"],
    "aud_l2_2": ["KOL 及網紅管理", "KOL and influencer management"],
    "aud_l2_3": ["事業方向及代理", "Career direction & representation"],
    "aud_k3": ["給製作公司", "FOR PRODUCTIONS"],
    "aud_h3": ["一站式製作", "One-stop production"],
    "aud_p3": ["從概念到內容 — 廣告、商業影片及社交媒體管理，一個團隊包辦。", "From concept to content — film, commercials and social media management under one roof."],
    "aud_l3_1": ["廣告及品牌影片製作", "Commercial & brand film production"],
    "aud_l3_2": ["劇場及短片製作", "Theater & short film work"],
    "aud_l3_3": ["社交媒體及內容策略", "Social media & content strategy"],
    "aud_link1": ["探索服務 →", "Explore services →"],
    "aud_link3": ["瀏覽作品 →", "See our work →"],
    # services
    "svc_eyebrow": ["我們的服務", "Our Services"],
    "svc_h2": ["品牌所需的一切，<span class=\"accent\">一個夢幻團隊</span>", "Everything your brand needs, <span class=\"accent\">one dream team</span>"],
    "svc_sub": ["從選角到內容 — 製作、形象建立及社交媒體增長，一站式完成。", "From casting to content — production, image building and social growth under one roof."],
    "svc1_h": ["一站式服務方案", "一站式服務方案"],
    "svc1_p": ["整合模特兒管理、影片製作、廣告策略及社交媒體管理，為品牌提供一站式服務方案。", "Integrated model management, film production, advertising strategy and social media management — one complete solution for brands."],
    "svc2_h": ["個人化形象提升", "個人化形象提升"],
    "svc2_p": ["量身訂製的形象提升方案，包括專業拍攝、影片剪接等一條龍服務。", "Tailor-made image enhancement including professional shooting and video editing — full-service from start to finish."],
    "svc3_h": ["KOL / 模特兒管理", "KOL / 模特兒管理"],
    "svc3_p": ["精心挑選和管理模特兒，透過專業形象指導和培訓，提升表現力。", "Carefully selected and managed talent, empowered through professional image coaching and training."],
    "svc4_h": ["社交媒體管理", "社交媒體管理"],
    "svc4_p": ["Instagram、Facebook、TikTok 全平台策略，建立強大的品牌影響力。", "Full-platform strategy across Instagram, Facebook and TikTok to build strong brand presence."],
    # steps
    "steps_eyebrow": ["合作流程", "How it works"],
    "steps_h2": ["簡報 → 選角 → 拍攝 → <span class=\"accent\">交付</span>", "Brief → Cast → Create → <span class=\"accent\">Deliver</span>"],
    "steps_sub": ["從第一次通話到最終成品，簡單而成熟的流程。", "A simple, proven process from first call to final cut."],
    "step1_h": ["簡報", "Brief"],
    "step1_p": ["告訴我們您的品牌、目標與預算，我們一起擬定方案。", "Tell us about your brand, your goals and your budget. We shape the brief together."],
    "step2_h": ["選角", "Cast"],
    "step2_p": ["我們為您配對合適的模特兒與製作團隊，實現您的構想。", "We match the right models and production crew to bring your vision to life."],
    "step3_h": ["拍攝", "Create"],
    "step3_p": ["拍攝、造型、剪接 — 一個專屬團隊由概念跟進至成品。", "Shooting, styling, editing — one dedicated team from concept to final cut."],
    "step4_h": ["交付", "Deliver"],
    "step4_p": ["按時交付適用於平面、銀幕及社交媒體的宣傳內容。", "Campaign-ready content across print, screen and social, on time."],
    # models
    "models_eyebrow": ["模特兒", "Models"],
    "models_h2": ["認識 Stellar Dream 的<span class=\"accent\">面孔</span>", "Meet the <span class=\"accent\">faces</span> of Stellar Dream"],
    "models_sub": ["精心匯集的多元人才 — 獨特個性，隨時為您的品牌注入生命力。", "A curated roster of diverse talent — unique personalities ready to bring your brand to life."],
    # social
    "social_eyebrow": ["社交媒體", "Social Media"],
    "social_h2": ["追蹤我們 <span class=\"accent\">@ stellar dream</span>", "Follow us <span class=\"accent\">@ stellar dream</span>"],
    "social_sub": ["最新拍攝、幕後花絮及企劃作品 — 歡迎追蹤我們的社交平台。", "Latest shoots, behind-the-scenes and campaign work — follow along on our social platforms."],
    # stats
    "stat1_b": ["2024年創立", "EST. 2024"],
    "stat1_s": ["香港製作公司", "Hong Kong production house"],
    "stat2_b": ["12+", "12+"],
    "stat2_s": ["旗下模特兒", "Models on the roster"],
    "stat3_b": ["4合1", "4-IN-1"],
    "stat3_s": ["管理 · 影片 · 形象 · 社交", "Management · Film · Image · Social"],
    # contact
    "contact_eyebrow": ["聯絡我們", "Contact Us"],
    "contact_h2": ["與我們<span class=\"accent\">聯繫！</span>", "Get in <span class=\"accent\">touch!</span>"],
    "contact_sub": ["有項目構思或正在尋找人才？歡迎隨時聯絡。", "Have a project in mind or looking for talent? Let's talk."],
    "contact_studio": ["工作室", "Studio"],
    "contact_email": ["電郵", "Email"],
    "contact_ig": ["Instagram", "Instagram"],
    "form_first": ["名字 *", "First Name *"],
    "form_first_ph": ["名字", "First name"],
    "form_last": ["姓氏 *", "Last Name *"],
    "form_last_ph": ["姓氏", "Last name"],
    "form_email": ["電郵 *", "Email *"],
    "form_email_ph": ["you@example.com", "you@example.com"],
    "form_subject": ["主題", "Subject"],
    "form_subject_ph": ["我們可以如何協助？", "How can we help?"],
    "form_msg": ["訊息", "Message"],
    "form_msg_ph": ["告訴我們您的項目…", "Tell us about your project…"],
    "form_btn": ["提交", "Submit"],
    "form_note": ["您的查詢將直接送達我們的信箱 — stellardreamhk@gmail.com", "Your enquiry goes straight to our inbox — stellardreamhk@gmail.com"],
    "form_done": ["正在開啟您的電郵應用程式…（亦可直接電郵 stellardreamhk@gmail.com）", "Opening your email app… (or email us at stellardreamhk@gmail.com)"],
    # footer
    "foot_brand": ["通往專業人才的橋樑。自2024年起，以創意驅動模特兒管理與品牌形象。", "Your Gateway to Professional Talent. Model management and brand image, powered by creativity since 2024."],
    "foot_explore": ["探索", "Explore"],
    "foot_contact": ["聯絡", "Contact"],
    "foot_copy": ["© 2024 Stellar Dream Production Limited. 版權所有。", "© 2024 by Stellar Dream Production Limited. All rights reserved."],
    # services page
    "svc_crumb": ["服務", "Services"],
    "svc_pg_h1": ["新星計劃 <span class=\"accent\">服務</span>", "Rising Star Plan <span class=\"accent\">Services</span>"],
    "svc_pg_sub": ["一站式模特兒管理及品牌形象服務 — 從選角到內容，同一個專屬團隊。", "One-stop model management and brand image services — from casting to content, one dedicated team."],
    "svcp1": ["整合模特兒管理、影片製作、廣告策略、社交媒體管理及個人化形象提升，為品牌提供一站式服務方案。", "Integrated model management, film production, advertising strategy, social media management and personal image enhancement — one complete solution for brands."],
    "svcp2": ["我們提供量身訂製的形象提升方案，包括專業拍攝、影片剪接等一條龍服務，幫助您在數碼時代展示最優秀的自己。", "Tailor-made image enhancement including professional shooting and video editing — full service that helps you put your best self forward in the digital age."],
    "svcp3": ["我們精心挑選和管理模特兒，確保他們符合您的品牌形象和需求，並透過專業形象指導和培訓提升表現力。", "We carefully select and manage models to match your brand image and needs, lifting their performance through professional coaching and training."],
    "svcp4": ["我們專注於為品牌提供全面的社交媒體管理服務，助您在 Instagram、Facebook、TikTok 等平台建立強大影響力。", "Full social media management that builds strong brand influence across Instagram, Facebook, TikTok and more."],
    # video pages
    "com_crumb": ["商業廣告", "Commercial"],
    "com_h1": ["商業廣告 <span class=\"accent\">Showreel</span>", "Commercial <span class=\"accent\">Showreel</span>"],
    "com_sub": ["廣告及品牌影片 — 由 Stellar Dream 團隊執導、拍攝及製作。", "Advertising and brand films — directed, shot and produced by the Stellar Dream team."],
    "th_crumb": ["劇場", "Theater"],
    "th_h1": ["劇場 <span class=\"accent\">&amp; 影片</span>", "Theater <span class=\"accent\">&amp; Film</span>"],
    "th_sub": ["短片及劇場作品 — 用心訴說的故事，為大銀幕而製作。", "Short films and theatrical work — stories told with heart, crafted for the big screen."],
    "vid_preview": ["預覽", "Preview"],
    "vid_play": ["播放", "Play"],
    "vid_hint": ["僅供預覽 — 此存檔暫未提供影片託管", "Preview only — video hosting not available in this archive"],
    # social page
    "soc_crumb": ["社交媒體", "Social Media"],
    "soc_h1": ["追蹤我們的<span class=\"accent\">社交平台</span>", "Follow us on our <span class=\"accent\">social platforms</span>"],
    "soc_sub": ["瀏覽我們的最新作品、企劃及幕後花絮。", "See our latest work, campaigns and behind-the-scenes moments."],
    "soc_cta_eyebrow": ["繼續拍", "Keep rolling"],
    "soc_cta_h2": ["每週發布新作品。<br>追蹤 <span class=\"accent\">@stellar dream</span> 緊貼最新動態。", "New work drops weekly.<br>Follow <span class=\"accent\">@stellar dream</span> to stay in the loop."],
}

def t(key):
    """Emit a data-i18n span. Default content = Chinese (main language)."""
    zh, en = I18N[key]
    return f'<span class="i18n" data-i18n="{key}">{zh}</span>'

NAV_LINKS = [
    ("/", "nav_home"),
    ("/#about", "nav_about"),
    ("/services", "nav_services"),
    ("/#models", "nav_models"),
    ("/commercial", "nav_commercial"),
    ("/theater", "nav_theater"),
    ("/social", "nav_social"),
    ("/apply", "nav_apply"),
]

def nav(active):
    links = "".join(
        f'<li><a href="{href}"{" class=active" if href==active else ""}>{t(key)}</a></li>'
        for href, key in NAV_LINKS
    )
    return f'''<nav class="nav" id="siteNav">
  <div class="nav-inner">
    <a href="/" class="nav-logo"><img src="{LOGO}" alt="Stellar Dream">Stellar Dream</a>
    <ul class="nav-links">{links}</ul>
    <button class="lang-btn" id="langToggle" type="button" aria-label="Language">EN</button>
    <a href="/#contact" class="btn btn-primary btn-sm nav-cta">{t("nav_cta")}</a>
    <button class="burger" id="burger" aria-label="Menu"><span></span><span></span><span></span></button>
  </div>
  <div class="mobile-menu" id="mobileMenu">
    {''.join(f'<a href="{h}">{t(k)}</a>' for h, k in NAV_LINKS)}
    <a href="/#contact" class="btn btn-primary">{t("nav_cta")}</a>
  </div>
</nav>'''

FOOTER = f'''<footer class="footer">
  <div class="container">
    <div class="footer-grid">
      <div>
        <div class="brand"><img src="/assets/img/logo.png" alt="Stellar Dream">Stellar Dream</div>
        <p>{t("foot_brand")}</p>
      </div>
      <div>
        <h4>{t("foot_explore")}</h4>
        <a href="/">{t("nav_home")}</a>
        <a href="/#about">{t("nav_about")}</a>
        <a href="/services">{t("nav_services")}</a>
        <a href="/#models">{t("nav_models")}</a>
        <a href="/commercial">{t("nav_commercial")}</a>
        <a href="/theater">{t("nav_theater")}</a>
        <a href="/social">{t("nav_social")}</a>
        <a href="/apply">{t("nav_apply")}</a>
      </div>
      <div>
        <h4>{t("foot_contact")}</h4>
        <a href="mailto:stellardreamhk@gmail.com">stellardreamhk@gmail.com</a>
        <a href="https://www.instagram.com/stellardreamproduction/" target="_blank" rel="noopener">Instagram — stellar dream</a>
        <a href="https://www.youtube.com/@%E7%B9%BC%E7%BA%8C%E6%8B%8DKeeprolling" target="_blank" rel="noopener">YouTube — 續拍Keeprolling</a>
        <a href="https://www.facebook.com/share/1BYCnwxugA/?mibextid=wwXIfr" target="_blank" rel="noopener">Facebook</a>
      </div>
    </div>
    <div class="footer-bottom">
      <span>{t("foot_copy")}</span>
      <span>Flat F, 27/F, Shield Industrial Centre, Tsuen Wan, N.T.</span>
    </div>
  </div>
</footer>'''

I18N_JS = "const I18N=" + __import__("json").dumps(I18N, ensure_ascii=False) + ";"

SCRIPT = f'''<script>
const nav=document.getElementById('siteNav');
addEventListener('scroll',()=>{{nav.style.boxShadow=scrollY>8?'0 8px 30px rgba(0,0,0,.5)':'none'}},{{passive:true}});
// burger
const burger=document.getElementById('burger'),mm=document.getElementById('mobileMenu');
if(burger&&mm)burger.addEventListener('click',()=>mm.classList.toggle('open'));
// reveal on scroll (xstar tuning: -5% rootMargin, threshold .05)
const io=new IntersectionObserver(es=>es.forEach(e=>{{if(e.isIntersecting){{e.target.classList.add('in');io.unobserve(e.target)}}}}),{{rootMargin:'0px 0px -5% 0px',threshold:.05}});
document.querySelectorAll('.reveal').forEach(el=>io.observe(el));
// Language toggle — Chinese (zh-HK) is the MAIN language, English secondary
{I18N_JS}
let lang=null;
try{{lang=localStorage.getItem('sd_lang')}}catch(e){{}}
if(lang!=='zh'&&lang!=='en')lang='zh';
function applyLang(){{
  document.documentElement.lang = lang==='zh' ? 'zh-HK' : 'en';
  const idx = lang==='zh' ? 0 : 1;
  document.querySelectorAll('[data-i18n]').forEach(el=>{{
    const k=el.getAttribute('data-i18n'); if(I18N[k]) el.innerHTML=I18N[k][idx];
  }});
  const btn=document.getElementById('langToggle');
  if(btn) btn.textContent = lang==='zh' ? 'EN' : '中文';
  try{{localStorage.setItem('sd_lang',lang)}}catch(e){{}}
}}
const lt=document.getElementById('langToggle');
if(lt)lt.addEventListener('click',()=>{{lang = lang==='zh'?'en':'zh'; applyLang();}});
applyLang();
// contact form -> mailto fallback
const form=document.getElementById('contactForm');
if(form){{form.addEventListener('submit',e=>{{e.preventDefault();
  const f=form.elements,body=encodeURIComponent('First: '+f.first.value+'\\nLast: '+f.last.value+'\\nEmail: '+f.email.value+'\\nSubject: '+f.subject.value+'\\n\\n'+f.message.value);
  location.href='mailto:stellardreamhk@gmail.com?subject='+encodeURIComponent((f.subject.value||'Stellar Dream enquiry'))+'&body='+body;
  form.querySelector('.form-note').textContent=I18N['form_done'][lang==='zh'?0:1];}});}}
// video player
const stage=document.getElementById('videoStage');
if(stage){{document.querySelectorAll('.vcard').forEach(c=>{{
  c.addEventListener('click',()=>{{
    document.querySelectorAll('.vcard').forEach(x=>x.classList.remove('active'));
    c.classList.add('active');
    const v=c.dataset;
    if(v.vimeo){{
      stage.innerHTML='<iframe src="https://player.vimeo.com/video/'+v.vimeo+'?autoplay=1&title=0&byline=0&portrait=0" allow="autoplay; fullscreen" allowfullscreen></iframe>';
    }}else{{
      stage.innerHTML='<img class="poster" src="'+v.poster+'" alt=""><div class="video-play"><div class="ring"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></div></div>'
        +'<span class="video-hint">'+I18N['vid_hint'][lang]+'</span>';
      stage.querySelector('.video-play').addEventListener('click',function(){{this.replaceWith('');}});
    }}
    stage.scrollIntoView({{behavior:'smooth',block:'center'}});
  }});
}});}}
</script>'''

def page(title, desc, active, body):
    return f'''<!DOCTYPE html>
<html lang="zh-HK">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{title} | Stellar Dream 星藝創作</title>
<meta name="description" content="{html.escape(desc)}">
<link rel="icon" href="/assets/img/logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Noto+Sans+TC:wght@400;500;700;900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/css/xstar.css">
</head>
<body>
<div class="starfield-bg" aria-hidden="true"><canvas class="starfield"></canvas></div>
{nav(active)}
{body}
{FOOTER}
<script src="/assets/js/starfield.js"></script>
{SCRIPT}
</body>
</html>'''

# ---------------- INDEX ----------------
MARQUEE_KEYS = ["mq1", "mq2", "mq3", "mq4", "mq5", "mq6", "mq7", "mq8"]
marquee = '<div class="marquee"><div class="marquee-track">' + "".join(f'{t(k)}'*2 for k in MARQUEE_KEYS) + "</div></div>"

MODEL_IMGS = [
 "e38184_a2b96a05b4da4a279f473544bd2dcaac~mv2_w480_h722.jpg",
 "e38184_9a31db84525e44c2b0c6b82b18b9543d~mv2_w480_h722.jpg",
 "e38184_b06ebe29dd9f47b5be2e06c1ca71bb62~mv2_w480_h637.jpg",
 "e38184_f90e41efa8dd4912b2b6f84d2d72b8c1~mv2_w480_h722.jpg",
 "e38184_baad5f432a864bf9a228a44fbab96dc9~mv2_w480_h642.jpg",
 "e38184_d867b3ba871c4f0896a898d43afa413a~mv2_w480_h637.jpg",
 "e38184_57273f82597a40d19ebaf38fd2f36e6d~mv2_w480_h640.jpg",
 "e38184_b5f9af4562134d929a78c836c6c4f3eb~mv2_w480_h719.jpg",
 "e38184_4c5c11a5114d417daf21c19df113d5ad~mv2_w480_h719.jpg",
 "e38184_340115583a324ed2af8e6d042f586453~mv2_w480_h719.jpg",
 "e38184_3dcc932686f04d9eb9e62837bf185472~mv2_w480_h719.jpg",
 "e38184_4e355dddfb6049faaf4e02781ba99232~mv2_w480_h687.jpg",
]
gallery = '<div class="gallery">' + "".join(f'<div class="g-item reveal"><img loading="lazy" src="/assets/img/{m}" alt="Stellar Dream model"></div>' for m in MODEL_IMGS) + '</div>'

ICO = {
 "spark":"<path d=\"M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z\"/>",
 "user":"<path d=\"M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2\"/><circle cx=\"12\" cy=\"7\" r=\"4\"/>",
 "megaphone":"<path d=\"M3 11l18-8v18L3 13v-2z\"/><path d=\"M3 13v3l4 1\"/>",
 "chart":"<path d=\"M3 3v18h18\"/><path d=\"M7 15l4-6 4 3 5-8\"/>",
 "camera":"<path d=\"M23 7l-7 5 7 5V7z\"/><rect x=\"1\" y=\"5\" width=\"15\" height=\"14\" rx=\"2\"/>",
 "film":"<rect x=\"2\" y=\"4\" width=\"20\" height=\"16\" rx=\"2\"/><path d=\"M7 4v16M17 4v16M2 9h5M2 15h5M17 9h5M17 15h5\"/>",
 "globe":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20z\"/>",
 "heart":"<path d=\"M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z\"/>",
}
def ico(name, size=22):
    return f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{ICO[name]}</svg>'

svg_1 ="<svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M8 12h8M12 8v8\"/></svg>"
svg_2 ="<svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"7\" cy=\"12\" r=\"3\"/><circle cx=\"17\" cy=\"6\" r=\"3\"/><circle cx=\"17\" cy=\"18\" r=\"3\"/><path d=\"M9.8 10.8l4.4-3.6M9.8 13.2l4.4 3.6\"/></svg>"
svg_3 ="<svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M22 2 11 13\"/><path d=\"M22 2l-7 20-4-9-9-4z\"/></svg>"
svg_4 ="<svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M5 3v18M5 3h14v18H5\"/><path d=\"M12 3v18M9 7h2M9 12h2M9 17h2\"/></svg>"

aud_cards = f'''<section class="section" id="audiences">
  <div class="container">
    <div class="section-head center reveal">
      <div class="eyebrow">{t("aud_eyebrow")}</div>
      <h2>{t("aud_h2")}</h2>
      <p class="sub">{t("aud_sub")}</p>
    </div>
    <div class="aud-grid">
      <div class="aud-card reveal">
        <div class="aud-num">{t("aud_k1")}</div>
        <h3>{t("aud_h1")}</h3>
        <p>{t("aud_p1")}</p>
        <ul>
          <li>{svg_1}<span>{t("aud_l1_1")}</span></li>
          <li>{svg_2}<span>{t("aud_l1_2")}</span></li>
          <li>{svg_3}<span>{t("aud_l1_3")}</span></li>
        </ul>
        <a class="aud-link" href="/services">{t("aud_link1")}</a>
      </div>
      <div class="aud-card reveal">
        <div class="aud-num">{t("aud_k2")}</div>
        <h3>{t("aud_h2c")}</h3>
        <p>{t("aud_p2")}</p>
        <ul>
          <li>{svg_1}<span>{t("aud_l2_1")}</span></li>
          <li>{svg_2}<span>{t("aud_l2_2")}</span></li>
          <li>{svg_3}<span>{t("aud_l2_3")}</span></li>
        </ul>
        <a class="aud-link" href="/services">{t("aud_link1")}</a>
      </div>
      <div class="aud-card reveal-right">
        <div class="aud-num">{t("aud_k3")}</div>
        <h3>{t("aud_h3")}</h3>
        <p>{t("aud_p3")}</p>
        <ul>
          <li>{svg_1}<span>{t("aud_l3_1")}</span></li>
          <li>{svg_2}<span>{t("aud_l3_2")}</span></li>
          <li>{svg_3}<span>{t("aud_l3_3")}</span></li>
        </ul>
        <a class="aud-link" href="/commercial">{t("aud_link3")}</a>
      </div>
    </div>
  </div>
</section>'''

index_body = f'''<!-- HERO -->
<header class="hero">
  <div class="beam-strong" style="top:12%;left:0;width:55vw"></div>
  <div class="beam thin" style="top:38%;left:0;width:34vw"></div>
  <div class="beam broad" style="top:70%;left:0;width:48vw"></div>
  <div class="container hero-grid">
    <div class="reveal">
      <span class="hero-badge">{t("hero_badge")}</span>
      <h1>{t("hero_h1")}</h1>
      <p class="sub">{t("hero_sub")}</p>
      <div class="hero-actions">
        <a href="/services" class="btn btn-primary">{t("hero_btn1")}</a>
        <a href="/#models" class="btn btn-ghost">{t("hero_btn2")}</a>
      </div>
    </div>
    <div class="hero-photo reveal-left">
      <img src="/assets/img/e38184_340115583a324ed2af8e6d042f586453~mv2_w480_h719.jpg" alt="Stellar Dream model">
      <div class="hero-caption">{t("hero_caption")}</div>
    </div>
  </div>
</header>
{marquee}

<!-- ABOUT -->
<section class="section" id="about">
  <div class="container about-grid">
    <div class="about-copy reveal">
      <div class="eyebrow">{t("about_eyebrow")}</div>
      <span class="about-en">ABOUT US!</span>
      <span class="about-zh">星藝創作 Stellar Dream Production</span>
      <p>{t("about_p1")}</p>
      <p>{t("about_p2")}</p>
      <p>{t("about_p3")}</p>
    </div>
    <div class="about-photo reveal">
      <img src="/assets/img/about-prod.jpg" alt="Stellar Dream production team at work">
    </div>
  </div>
</section>

{aud_cards}

<!-- SERVICES -->
<section class="section surface" id="services">
  <div class="container">
    <div class="section-head reveal">
      <div class="eyebrow">{t("svc_eyebrow")}</div>
      <h2>{t("svc_h2")}</h2>
      <p class="sub">{t("svc_sub")}</p>
    </div>
    <div class="svc-grid">
      <a class="svc-card reveal" href="/services">
        <div class="svc-ico">{ico("spark")}</div>
        <h3>{t("svc1_h")}</h3>
        <p>{t("svc1_p")}</p>
      </a>
      <a class="svc-card reveal" href="/services">
        <div class="svc-ico">{ico("user")}</div>
        <h3>{t("svc2_h")}</h3>
        <p>{t("svc2_p")}</p>
      </a>
      <a class="svc-card reveal" href="/services">
        <div class="svc-ico">{ico("megaphone")}</div>
        <h3>{t("svc3_h")}</h3>
        <p>{t("svc3_p")}</p>
      </a>
      <a class="svc-card reveal" href="/services">
        <div class="svc-ico">{ico("chart")}</div>
        <h3>{t("svc4_h")}</h3>
        <p>{t("svc4_p")}</p>
      </a>
    </div>
  </div>
</section>

<!-- HOW IT WORKS -->
<section class="section">
  <div class="container">
    <div class="section-head center reveal">
      <div class="eyebrow">{t("steps_eyebrow")}</div>
      <h2>{t("steps_h2")}</h2>
      <p class="sub">{t("steps_sub")}</p>
    </div>
    <div class="steps">
      <div class="step reveal"><div class="step-num">01</div><h3>{t("step1_h")}</h3><p>{t("step1_p")}</p></div>
      <div class="step reveal"><div class="step-num">02</div><h3>{t("step2_h")}</h3><p>{t("step2_p")}</p></div>
      <div class="step reveal"><div class="step-num">03</div><h3>{t("step3_h")}</h3><p>{t("step3_p")}</p></div>
      <div class="step reveal"><div class="step-num">04</div><h3>{t("step4_h")}</h3><p>{t("step4_p")}</p></div>
    </div>
  </div>
</section>

<!-- MODELS -->
<section class="section surface" id="models">
  <div class="container">
    <div class="section-head center reveal">
      <div class="eyebrow">{t("models_eyebrow")}</div>
      <h2>{t("models_h2")}</h2>
      <p class="sub">{t("models_sub")}</p>
    </div>
    {gallery}
  </div>
</section>

<!-- SOCIAL -->
<section class="section" id="social">
  <div class="container">
    <div class="section-head reveal">
      <div class="eyebrow">{t("social_eyebrow")}</div>
      <h2>{t("social_h2")}</h2>
      <p class="sub">{t("social_sub")}</p>
    </div>
    <div class="socials">
      <a class="social-card reveal" href="https://www.instagram.com/stellardreamproduction/" target="_blank" rel="noopener">
        <div class="social-ico ig">IG</div>
        <div class="social-meta"><b>stellar dream</b><span>Instagram</span></div>
      </a>
      <a class="social-card reveal" href="https://www.instagram.com/keeprolling130/" target="_blank" rel="noopener">
        <div class="social-ico ig">IG</div>
        <div class="social-meta"><b>keeprolling130</b><span>Instagram</span></div>
      </a>
      <a class="social-card reveal" href="https://www.youtube.com/@%E7%B9%BC%E7%BA%8C%E6%8B%8DKeeprolling" target="_blank" rel="noopener">
        <div class="social-ico yt">YT</div>
        <div class="social-meta"><b>續拍Keeprolling</b><span>YouTube</span></div>
      </a>
      <a class="social-card reveal" href="https://www.facebook.com/share/1BYCnwxugA/?mibextid=wwXIfr" target="_blank" rel="noopener">
        <div class="social-ico fb">f</div>
        <div class="social-meta"><b>Stellar Dream</b><span>Facebook</span></div>
      </a>
    </div>
  </div>
</section>

<!-- STATS -->
<section class="section surface">
  <div class="container">
    <div class="stats">
      <div class="stat reveal"><b>{t("stat1_b")}</b><span>{t("stat1_s")}</span></div>
      <div class="stat reveal"><b>{t("stat2_b")}</b><span>{t("stat2_s")}</span></div>
      <div class="stat reveal"><b>{t("stat3_b")}</b><span>{t("stat3_s")}</span></div>
    </div>
  </div>
</section>

<!-- CONTACT -->
<section class="section" id="contact" style="margin-bottom:0">
  <div class="container contact-grid">
    <div class="contact-info reveal">
      <div class="eyebrow">{t("contact_eyebrow")}</div>
      <h2>{t("contact_h2")}</h2>
      <p class="sub" style="margin:14px 0 10px">{t("contact_sub")}</p>
      <div class="contact-row">
        <div class="contact-ico"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg></div>
        <div><b>{t("contact_studio")}</b><p>Flat F, 27/F, Shield Industrial Centre, Tsuen Wan, N.T.</p></div>
      </div>
      <div class="contact-row">
        <div class="contact-ico"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg></div>
        <div><b>{t("contact_email")}</b><p>stellardreamhk@gmail.com</p></div>
      </div>
      <div class="contact-row">
        <div class="contact-ico"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg></div>
        <div><b>{t("contact_ig")}</b><p>@stellardreamproduction</p></div>
      </div>
    </div>
    <form class="form reveal" id="contactForm">
      <div class="form-grid">
        <div class="field"><label>{t("form_first")}</label><input name="first" required placeholder="{I18N['form_first_ph'][0]}"></div>
        <div class="field"><label>{t("form_last")}</label><input name="last" required placeholder="{I18N['form_last_ph'][0]}"></div>
        <div class="field full"><label>{t("form_email")}</label><input type="email" name="email" required placeholder="{I18N['form_email_ph'][0]}"></div>
        <div class="field full"><label>{t("form_subject")}</label><input name="subject" placeholder="{I18N['form_subject_ph'][0]}"></div>
        <div class="field full"><label>{t("form_msg")}</label><textarea name="message" placeholder="{I18N['form_msg_ph'][0]}"></textarea></div>
      </div>
      <button class="btn btn-primary" type="submit">{t("form_btn")}</button>
      <p class="form-note">{t("form_note")}</p>
    </form>
  </div>
</section>'''

# ---------------- SERVICES ----------------
services_body = f'''<header class="page-hero">
  <div class="beam-strong" style="top:18%;left:0;width:48vw"></div>
  <div class="beam thin" style="top:60%;left:0;width:30vw"></div>
  <div class="container reveal">
    <span class="crumb">{t("svc_crumb")}</span>
    <h1>{t("svc_pg_h1")}</h1>
    <p class="sub">{t("svc_pg_sub")}</p>
  </div>
</header>
<section class="section-tight">
  <div class="container">
<div class="svc reveal">
  <div>
    <div class="svc-num">01</div>
    <h3>{t("svc1_h")}</h3>
  </div>
  <div>
    <p>{t("svcp1")}</p>
    <div class="svc-tags"><span class="tag">品牌形象塑造</span><span class="tag">市場定位策略</span><span class="tag">跨媒體項目發展</span></div>
  </div>
</div>

<div class="svc reveal">
  <div>
    <div class="svc-num">02</div>
    <h3>{t("svc2_h")}</h3>
  </div>
  <div>
    <p>{t("svcp2")}</p>
    <div class="svc-tags"><span class="tag">專業攝影團隊</span><span class="tag">多樣化拍攝場景</span><span class="tag">影片後期製作</span><span class="tag">產品拍攝服務</span></div>
  </div>
</div>

<div class="svc reveal">
  <div>
    <div class="svc-num">03</div>
    <h3>{t("svc3_h")}</h3>
  </div>
  <div>
    <p>{t("svcp3")}</p>
    <div class="svc-tags"><span class="tag">模特兒選拔與管理</span><span class="tag">形象指導培訓</span><span class="tag">廣告接洽服務</span><span class="tag">職業發展建議</span></div>
  </div>
</div>

<div class="svc reveal">
  <div>
    <div class="svc-num">04</div>
    <h3>{t("svc4_h")}</h3>
  </div>
  <div>
    <p>{t("svcp4")}</p>
    <div class="svc-tags"><span class="tag">內容創作與發佈</span><span class="tag">多平台優化</span><span class="tag">數據分析服務</span><span class="tag">廣告投放策略</span></div>
  </div>
</div>
  </div>
</section>'''

# ---------------- COMMERCIAL / THEATER ----------------
def video_pages(kind):
    if kind == "commercial":
        cfg = [
            ("MANN Wear", "00:23", "84770f_737fb5dcd58c410d9edb5fe970221b6b~mv2_w785_h442.jpg", None, "vid_preview"),
            ("Skate-Park", "00:27", "84770f_9ee476d3ff8f481496e0b0f95887afa9~mv2_w785_h442.jpg", "134735356", "vid_play"),
            ("Street-Sports", "00:27", "street-sports-poster.jpg", "134735357", "vid_play"),
        ]
        crumb = t("com_crumb")
        title = t("com_h1")
        sub = t("com_sub")
        hero_poster = "84770f_8068c050e0ab4776b1fd913f6b1ba375~mv2_w1610_h906.jpg"
        hero_alt = "MANN Wear"
    else:
        cfg = [
            ("Honey, I'm Home!", "00:31", "84770f_dc638a970498449b9200f53ca59d652c~mv2_w785_h442.jpg", None, "vid_preview"),
            ("Silence Now", "00:32", "84770f_e1058ada108f4891aad10a61468ee103~mv2_w785_h442.jpg", None, "vid_preview"),
            ("Live a Little", "00:29", "84770f_6b035ad5082a4ca29abdbdb0e708bb5d~mv2_w785_h442.jpg", None, "vid_preview"),
        ]
        crumb = t("th_crumb")
        title = t("th_h1")
        sub = t("th_sub")
        hero_poster = "84770f_b58f6d9ae76644ba8f5c85821c907f24~mv2_w1610_h906.jpg"
        hero_alt = "Honey, I'm Home!"

    vcards = ""
    for i, (name, dur, poster, vimeo, status) in enumerate(cfg):
        active = " active locked" if i == 0 else ""
        dsv = f' data-vimeo="{vimeo}"' if vimeo else ""
        vcards += f'''<div class="vcard{active} reveal"{dsv} data-poster="/assets/img/{poster}">
        <div class="vcard-thumb"><img src="/assets/img/{poster}" alt="{name}"><span class="vcard-dur">{dur}</span></div>
        <div class="vcard-body"><b>{name}</b><span>{t(status)}</span></div>
      </div>'''

    return f'''<header class="page-hero">
  <div class="beam-strong" style="top:18%;left:0;width:48vw"></div>
  <div class="beam thin" style="top:60%;left:0;width:30vw"></div>
  <div class="container reveal">
    <span class="crumb">{crumb}</span>
    <h1>{title}</h1>
    <p class="sub">{sub}</p>
  </div>
</header>
<section class="section-tight">
  <div class="container">
    <div class="video-stage reveal" id="videoStage">
      <img class="poster" src="/assets/img/{hero_poster}" alt="{hero_alt}">
      <div class="video-play"><div class="ring"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></div></div>
      <span class="video-hint">{t("vid_hint")}</span>
    </div>
    <div class="vlist">
      {vcards}
    </div>
  </div>
</section>'''

# ---------------- SOCIAL ----------------
social_body = f'''<header class="page-hero">
  <div class="beam-strong" style="top:18%;left:0;width:48vw"></div>
  <div class="beam thin" style="top:60%;left:0;width:30vw"></div>
  <div class="container reveal">
    <span class="crumb">{t("soc_crumb")}</span>
    <h1>{t("soc_h1")}</h1>
    <p class="sub">{t("soc_sub")}</p>
  </div>
</header>
<section class="section" style="padding-top:56px">
  <div class="container">
    <div class="socials">
      <a class="social-card reveal" href="https://www.instagram.com/stellardreamproduction/" target="_blank" rel="noopener">
        <div class="social-ico ig">IG</div>
        <div class="social-meta"><b>stellar dream</b><span>Instagram</span></div>
      </a>
      <a class="social-card reveal" href="https://www.instagram.com/keeprolling130/" target="_blank" rel="noopener">
        <div class="social-ico ig">IG</div>
        <div class="social-meta"><b>keeprolling130</b><span>Instagram</span></div>
      </a>
      <a class="social-card reveal" href="https://www.youtube.com/@%E7%B9%BC%E7%BA%8C%E6%8B%8DKeeprolling" target="_blank" rel="noopener">
        <div class="social-ico yt">YT</div>
        <div class="social-meta"><b>續拍 Keeprolling</b><span>YouTube</span></div>
      </a>
      <a class="social-card reveal" href="https://www.facebook.com/share/1BYCnwxugA/?mibextid=wwXIfr" target="_blank" rel="noopener">
        <div class="social-ico fb">f</div>
        <div class="social-meta"><b>Stellar Dream</b><span>Facebook</span></div>
      </a>
    </div>
  </div>
</section>
<section class="section cta">
  <div class="container" style="text-align:center">
    <div class="eyebrow" style="justify-content:center">{t("soc_cta_eyebrow")}</div>
    <h2 style="max-width:700px;margin:0 auto">{t("soc_cta_h2")}</h2>
  </div>
</section>'''

# ---------------- WRITE ----------------
out = "/home/user/stellardream-clone"
pages = {
    "index.html": page("首頁", "Stellar Dream Production 星藝創作 — 通往專業人才的橋樑。香港模特兒管理、影片製作及品牌形象服務。", "/", index_body),
    "services.html": page("服務", "Stellar Dream Production 星藝創作 — 新星計劃：一站式模特兒管理及品牌形象服務。", "/services", services_body),
    "commercial.html": page("商業廣告", "Stellar Dream Production 星藝創作 — 廣告及品牌影片 Showreel。", "/commercial", video_pages("commercial")),
    "theater.html": page("劇場", "Stellar Dream Production 星藝創作 — 劇場及短片作品。", "/theater", video_pages("theater")),
    "social.html": page("社交媒體", "Stellar Dream Production 星藝創作 — 追蹤我們的社交平台。", "/social", social_body),
}
for fname, content in pages.items():
    with open(os.path.join(out, fname), "w", encoding="utf-8") as f:
        f.write(content)
    print("wrote", fname, len(content), "bytes")