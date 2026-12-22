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
export type Topic = {
  name:string
  label?:string
  icon:string
  description:string
  meta?:string
  links?:string
}

const topics:Topic[][]=[
  [],
  [
    {name:'Android developer',label:'Android',icon:'phone',description:'I work with maps, live location and group coordination, from finding the next campus shuttle to planning a stop on a road trip.',meta:'MyWay / Passakay'},
    {name:'Web developer',label:'Web',icon:'web',description:'I build storefronts and planning tools where the interface has to make a lot of data easy to compare.',meta:'ReyKenTrade / MyGenshinDashboard'},
    {name:'Python developer',label:'Python',icon:'code',description:'I use desktop applications to explore voice interaction and password-based encryption.',meta:'Encryption_Py / TsundereAIGirlfriend'}
  ],
  projects.map(([name,slug,meta,,summary,demo],i)=>({
    name,meta,description:summary,
    icon:['pin','bus','star','wheel','lock','chat'][i],
    label:['MyWay','Passakay','MyGenshin<br>Dashboard','ReyKenTrade','Encryption<br>_Py','Tsundere AI<br>Girlfriend'][i],
    links:link('Repository',github+'/'+slug)+(demo?link('Live site',demo):'')
  })),
  [
    {name:'Web',icon:'web',description:'TypeScript, JavaScript, React, Next.js, HTML and CSS',meta:'Interfaces and web applications'},
    {name:'Android',icon:'phone',description:'Kotlin, Java, Jetpack Compose, CameraX and ML Kit',meta:'Mobile development'},
    {name:'Backend & data',label:'Backend',icon:'data',description:'PHP, Laravel, Blade, Firebase Authentication and Realtime Database',meta:'Services and storage'},
    {name:'Desktop & voice',label:'Desktop',icon:'chat',description:'Python, Tkinter, Gemini and edge-tts',meta:'Desktop applications'},
    {name:'Tools',icon:'code',description:'Git, GitHub, Android Studio, Gradle, pnpm and Vercel',meta:'Development and deployment'}
  ],
  [
    {name:'Joshua Mangubat',label:'Identity',icon:'person',description:'I go by JoshMango online. I build Android apps, web applications and small desktop tools.',meta:'Full-stack developer'},
    {name:'Finding people',label:'Maps',icon:'pin',description:'Two of my Android projects answer a similar question. Where is everyone? In MyWay, it’s friends trying to meet up on a trip. In Passakay, it’s students looking for the next shuttle on campus.'},
    {name:'Comparing options',label:'Web apps',icon:'web',description:'ReyKenTrade is about finding tires for a car. My Genshin dashboard lets players see which pieces of gear are worth moving between characters.'},
    {name:'Desktop experiments',label:'Experiments',icon:'code',description:'On the desktop, I’ve used Python to explore text encryption and give a chat character a voice.'}
  ],
  [
    {name:'@JoshMango',label:'GitHub',icon:'person',description:'Find me on GitHub and follow what I’m building.',links:link('GitHub profile',github)+'<button id="copy" class="link">Copy link</button>'},
    {name:'Repositories',label:'Code',icon:'code',description:'Browse the full collection of public projects, read the source code and explore the commit history.',links:link('All repositories',github+'?tab=repositories')},
    {name:'Project questions',label:'Questions',icon:'chat',description:'Have a question or found a bug? Choose the project on GitHub and open an issue with the details.',links:link('Choose a project',github+'?tab=repositories')}
  ]
]
topics[0]=sections.map((name,i)=>({
  name,icon:['home','person','cube','code','star','chat'][i],
  description:['Return to the portrait and signature.','Explore my work across Android, web and desktop.','Browse six selected projects.','See the technologies behind the projects.','Get to know Joshua Mangubat.','Find me on GitHub.'][i]
}))
export {topics}
