export const sections=['Intro','Roles','Projects','Skills','About','Contact']
export const num=(i:number)=>String(i).padStart(2,'0')
const github='https://github.com/JoshMango'
const link=(text:string,url:string)=>`<a class="link" target="_blank" rel="noopener noreferrer" href="${url}">${text} <span>↗</span></a>`
const projects=[
  ['MyWay','MyWay','Kotlin · Jetpack Compose · Firebase','Group travel, on one map.','When a group splits up on a trip, MyWay helps friends find each other again. Share live locations, save places to a collection, and agree on the next stop in group chat.'],
  ['Passakay','Passakay-restored-','Java · Firebase · Google Maps · ML Kit','Where’s the next shuttle?','A campus shuttle tracker for the University of San Carlos. Passengers see approaching shuttles, drivers manage boarding with QR scans, and administrators coordinate vehicle assignments.'],
  ['MyGenshinDashboard','My-Genshin-Dashboard','TypeScript · Next.js · React','Plan a team around the gear you own.','Compare characters from public showcases, import an inventory, then weigh equipment swaps against energy targets and estimated damage. The planner also supports rotation simulations.','https://mygenshindashboard.vercel.app'],
  ['ReyKenTrade','ReyKenTrade_Laravel','PHP · Laravel · Blade','A tire storefront for Philippine drivers.','Customers can browse tires, save products, check out, and follow orders. The seller view brings the catalog and order management into the same application.'],
  ['Encryption_Py','Encryption_Py','Python · Tkinter','A desktop experiment in cryptography.','A small educational tool for turning text into ciphertext and recovering it with a password. A Tkinter window handles message input and displays the result.'],
  ['TsundereAIGirlfriend','Tsundere-AI-Girlfriend','Python · Gemini · edge-tts','A character with a voice.','Mika lives in a desktop chat window. Messages pair Gemini responses with selectable text-to-speech voices and swappable portraits.']
]
const projectList=projects.map(([title,slug,stack,tag,summary,demo],i)=>`
  <details name="projects" ${i===0?'open':''}>
    <summary><small>${num(i+1)}</small><b>${title}</b><span></span></summary>
    <div class="project">
      <h3>${tag}</h3><p>${summary}</p><div class="stack">${stack}</div>
      ${link('View repository',github+'/'+slug)} ${demo?link('Live site',demo):''}
    </div>
  </details>`).join('')
const rows=(pairs:string[][])=>pairs.map(([title,desc])=>`<section><h3>${title}</h3><p>${desc}</p></section>`).join('')
export const pages=[
  sections.map((name,i)=>`<button class="jump" data-go="${i}"><small>${num(i)}</small>${name}<span>↗</span></button>`).join(''),
  `<p class="lead">I’m Joshua Mangubat, a full-stack developer who builds for the web, Android and desktop.</p>`+rows([
    ['Android developer','I work with location, live updates and the small decisions that keep groups in sync, from the next shuttle to the next stop on a road trip.'],
    ['Web developer','I build storefronts and planning tools where the interface has to make a lot of data easy to compare.'],
    ['Python developer','I use desktop apps to explore ideas like voice interaction and password-based encryption.']
  ]),
  projectList+`<div class="more">${link('All repositories',github+'?tab=repositories')}</div>`,
  rows([
    ['Web','TypeScript, JavaScript, React, Next.js, HTML and CSS'],
    ['Android','Kotlin, Java, Jetpack Compose, CameraX and ML Kit'],
    ['Backend & data','PHP, Laravel, Blade, Firebase Authentication and Realtime Database'],
    ['Desktop & voice','Python, Tkinter, Gemini and edge-tts'],
    ['Tools','Git, GitHub, Android Studio, Gradle, pnpm and Vercel']
  ]),
  `<p class="lead">I go by JoshMango online. My name is Joshua Mangubat.</p>
    <p>Two of my Android projects answer a similar question. Where is everyone? In MyWay, it’s friends trying to meet up on a trip. In Passakay, it’s students looking for the next shuttle on campus.</p>
    <p>My web projects help people compare options. ReyKenTrade is about finding tires for a car. My Genshin dashboard lets players see which pieces of gear are worth moving between characters.</p>
    <p>On the desktop, I’ve used Python to explore text encryption and give a chat character a voice.</p>`,
  `<p class="lead">Find me on GitHub as <b>@JoshMango</b>.</p>
    <p>Have a question about one of my projects? Open an issue on its repository and tell me what you’re working on.</p>
    <div class="more">${link('GitHub profile',github)} ${link('Browse repositories',github+'?tab=repositories')}</div>
    <button id="copy">Copy profile link</button>`
]
export function renderPage(i:number) {
  return `<h2 id="heading">${i===0?'Menu':sections[i]}</h2>`+pages[i]+
    (i?`<button class="jump next" data-go="${(i+1)%sections.length}">${i===5?'Back to intro':'Next / '+sections[i+1]}<span>→</span></button>`:'')
}
