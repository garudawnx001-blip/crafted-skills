// All client copy below is taken word for word from craftedskills.in (Nov 2026).
// Only labels/microcopy needed by the new platform (buttons, dashboard labels) are new.

export const SITE = {
  name: 'Crafted Skills',
  altNames: ['CraftedSkills', 'Crafted Skill', 'Craftedskills.in', 'Crafted Skills Karnataka'],
  kannadaLine: 'ನಿಮ್ಮ ಕನಸುಗಳಿಗೆ ಹೊಸ ದಾರಿ!',
  tagline: 'LEARN · CREATE · GROW',
  email: 'hello.Craftedskills@gmail.com',
  phone: '+91 9008017290',
  phoneRaw: '919008017290',
  facebook: 'https://www.facebook.com/share/19bC5aq82Y/?mibextid=wwXIfr',
  instagram: 'https://www.instagram.com/craftedskillsofficial',
  // Affiliate commission is not published by the client yet. Set a number (e.g. 30) once confirmed.
  commissionPercent: 60 as number | null,
  legalName: 'CraftedSkills (Sole Proprietorship)',
  address: 'Hundi, Gattadhala Post, Badaga Banangala, Virajpet Taluk, Kodagu District, Karnataka – 571253',
}

export const HOME = {
  heroTitle: 'Learn Digital Skills in Kannada and Build Your Dreams from Home.',
  heroIntro:
    "Discover practical digital skills with Crafted Skills. Learn in Kannada, build your confidence, and explore new opportunities from the comfort of your home. Whether you're a homemaker, beginner, or aspiring entrepreneur, your journey starts here.",
  introTitle: 'Skills That Open New Possibilities',
  introText:
    'At Crafted Skills, we believe learning should be accessible, practical, and easy to understand. We offer digital-skills learning in Kannada to help people take their first steps, discover what they can do, and move towards their personal and professional goals.',
  aboutTitle: 'About Crafted Skills :',
  aboutLines: [
    'A learning platform built to make digital skills accessible in Kannada.',
    'We help homemakers, beginners and aspiring entrepreneurs build practical skills, confidence and explore new possibilities.',
  ],
  aboutTiles: ['Learning in Kannada', 'Practical Skills', 'New Possibilities'],
  closingTitle: 'Your Dreams Deserve A Chance',
  closingText:
    'Every new skill is a step towards new possibilities. Start learning in Kannada and discover what you can create from the comfort of your home.',
}

export const WHY = [
  { t: 'Learn in Kannada', d: 'Understand digital skills in a language that feels familiar and comfortable.' },
  { t: 'Beginner-Friendly', d: 'Take your first steps into digital learning without feeling overwhelmed.' },
  { t: 'Practical Learning', d: 'Focus on developing useful skills you can explore and practise.' },
  { t: 'Explore New Possibilities', d: 'Build confidence as you discover opportunities for personal and professional growth.' },
]

export const WHO = [
  { t: 'Homemakers', d: 'Make time for your own learning while balancing family responsibilities.', icon: 'home' },
  { t: 'Students & Beginners', d: 'Start learning and build your knowledge step by step.', icon: 'cap' },
  { t: 'Working Professionals', d: 'Explore additional skills for your personal and professional growth.', icon: 'case' },
  { t: 'Aspiring Entrepreneurs', d: 'Discover practical skills to support your business ambitions.', icon: 'idea' },
]

export type Course = { name: string; status: 'Available now' | 'Coming Soon' }
export type Bundle = { slug: string; name: string; price: number; image: string; tint: string; courses: Course[] }

const c = (name: string, live = false): Course => ({ name, status: live ? 'Available now' : 'Coming Soon' })

export const BUNDLES: Bundle[] = [
  { slug: 'crafted-digital-commerce', name: 'Crafted Digital Commerce', price: 1999, image: 'img/b-digital-commerce.webp', tint: '#cbb8ff',
    courses: [c('Video Editing'), c('Affiliate Marketing'), c('Digital Marketing')] },
  { slug: 'crafted-creators-studio', name: 'Crafted Creators Studio', price: 3499, image: 'img/b-creators-studio.webp', tint: '#ffe2a8',
    courses: [c('Graphic Designing', true), c('UGC'), c('Whishlink'), c('Personality Development')] },
  { slug: 'crafted-handmade-business', name: 'Crafted Handmade Business', price: 5999, image: 'img/b-handmade-business.webp', tint: '#cfe6c8',
    courses: [c('Soap Making'), c('Candle Making'), c('Handmade Jewels')] },
  { slug: 'crafted-venture', name: 'Crafted Venture', price: 8499, image: 'img/b-venture.webp', tint: '#ffc9df',
    courses: [c('Baking'), c('Mushroom Farming'), c('Drop Shipping'), c('Saree Business')] },
  { slug: 'crafted-career-and-finance', name: 'Crafted Career and Finance', price: 10999, image: 'img/b-career-finance.webp', tint: '#d6c6ff',
    courses: [c('Facebook Ads', true), c('Data Entry', true), c('Stock Market')] },
  { slug: 'crafted-passion', name: 'Crafted Passion', price: 13499, image: 'img/b-passion.webp', tint: '#c8dcff',
    courses: [c('Tailoring'), c('Embroidery'), c('Aari Work'), c('Content Writing with AI', true)] },
  { slug: 'crafted-beauty-and-creation', name: 'Crafted Beauty and Creation', price: 14999, image: 'img/b-beauty-creation.webp', tint: '#ffd0c4',
    courses: [c('Content Creation', true), c('Make-Up'), c('Mehandi')] },
]

export const bundleBySlug = (s: string) => BUNDLES.find((b) => b.slug === s)
// Rupees with paise when there are any (sums of paise can carry tiny float noise, so round to the paisa first)
export const inr = (v: number) => { const n = Math.round((Number(v) || 0) * 100) / 100; return '₹' + (Number.isInteger(n) ? n.toLocaleString('en-IN') : n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })) }

export const ALL_SKILLS = BUNDLES.flatMap((b) => b.courses.map((x) => x.name))

export const FOUNDERS = [
  {
    role: 'Founder', name: 'Vaishnavi', photo: 'img/founder-vaishnavi.webp', place: 'Kodagu, Karnataka',
    bio: [
      'Hi, I’m Vaishnavi from Kodagu, Karnataka. I’m a proud homemaker turned Digital Skills Mentor with over 4 years of experience in affiliate marketing and skill development.',
      'My journey has taught me that with the right skills, proper guidance, and consistent effort, anyone can take a step towards building a better future. I started my journey with a vision to grow personally and professionally, and today, I’m passionate about helping others discover their potential and learn practical digital skills.',
      'Through CraftedSkills, my mission is to make skill-based learning accessible in Kannada, especially for beginners, homemakers, and aspiring entrepreneurs who want to explore new opportunities from the comfort of their homes.',
      'I believe that learning should be simple, practical, and accessible to everyone. That’s why I’m committed to providing valuable training, guidance, and support to help learners build confidence, develop useful skills, and move forward towards their goals.',
    ],
  },
  {
    role: 'Co-Founder', name: 'Rachana', photo: 'img/founder-rachana.webp', place: 'Mandya District, Karnataka',
    bio: [
      'Hi, I’m Rachana from Mandya District, Karnataka.',
      'With 3.5 years of experience in Affiliate Marketing and Freelancing, I have developed expertise in Digital Marketing, Lead Generation, and Personal Branding.',
      'I am passionate about helping people discover their potential, learn valuable digital skills, and explore new opportunities in the online world.',
      'As a co-founder, my vision is to build a platform that empowers individuals, especially women and aspiring entrepreneurs, with the right skills, knowledge, and guidance to work towards financial independence.',
      'I believe that with continuous learning, dedication, and the right mindset, everyone has the potential to grow and create a better future.',
      'My mission is to empower people through digital education and create opportunities for growth, confidence, and independence.',
    ],
  },
]

export const ABOUT = {
  intro: [
    'Crafted Skills is a Karnataka-based online learning and digital skills training company committed to empowering people, especially homemakers and women, to learn valuable skills, discover their potential, and work towards their dreams from the comfort of their homes.',
    'We offer skill-focused online learning in Kannada, making digital education easier to understand and accessible to those who feel more comfortable learning in their own language.',
    'Our goal goes beyond teaching skills. We want to help people build confidence, become more independent, explore online business opportunities, and take meaningful steps towards a better future for themselves and their families.',
    'We believe that everyone deserves an opportunity to learn, grow, and pursue their dreams, regardless of their background or circumstances.',
  ],
  mission: [
    'We believe that every woman has a dream, every homemaker has hidden talents, and every individual deserves an opportunity to grow.',
    'At Crafted Skills, our mission is to make skill-based learning accessible in Kannada and help people overcome the uncertainty of where to begin. Through practical learning opportunities and guidance, we aim to help learners develop useful skills, gain confidence, and explore new possibilities for their future.',
  ],
  missionLine: 'Our mission is simple: to bring skills to every home, confidence to every learner, and hope to every dreamer.',
  dreams: [
    "At Crafted Skills, we don't just focus on learning new skills — we focus on helping people believe in themselves and create new possibilities for their future.",
    "Whether you're a homemaker, a beginner, or an aspiring entrepreneur, take the first step towards learning and growth.",
    'Crafted Skills – Learn in Kannada. Grow with Skills. Build Your Dreams from Home.',
  ],
}

export const AFFILIATE = {
  title: 'Our Affiliate Program',
  line: 'Recommend Crafted Skills and earn exciting commissions for every successful signup!',
  cta: 'Click the button to sign up and start sharing today!',
}

export const CONTACT = {
  eyebrow: "WE'RE HERE TO HELP",
  title: "Let's Connect! 💜",
  text: "Have questions about our courses or need assistance? Reach out to us. We're happy to help!",
  emailNote: 'For course enquiries and support',
  callNote: 'For direct assistance',
  formNote: "Fill out the form, and we'll get back to you.",
  followTitle: 'Follow our journey',
  followText: 'Stay connected for learning tips, creative ideas and updates from Crafted Skills',
}

export type Testimonial = { name: string; photo: string; text: string }
export const TESTIMONIALS: Testimonial[] = [
  { name: 'Basamma', photo: 'img/t-basamma.webp', text:
    'ನಾನೊಬ್ಬ housewife and 2 ಮಕ್ಕಳ ತಾಯಿ.\nನಾನು ಮೊದಲಿಗೆ ನನ್ನ ಕೈಯಲ್ಲಿ ಆಗಲ್ಲ! ಇದೆಲ್ಲ ನಮಗಲ್ಲ. ಅಂತ ಅಂದುಕೊಂಡಿದ್ದೆ but ನಾನು step by step ಈ  skills ಕಲಿತು work ಮಾಡಿದೆ . ನಾನು ಕೂಡ financial independent ಆಗಿ ಬದುಕುತಿದ್ದೇನೆ.\nನಾನು ಕೂಡ ಮನೆಯಲ್ಲಿ ಕೆಲಸ ಮಾಡಿಕೊಂಡು ಅದರ ಜೊತೆ ಈ Skills ಕಲಿತು work start ಮಾಡಿದ್ದೇನೆ ❤️🙏best platform ನಿಮ್ಮ carrer build ಮಾಡೋಕೆ 😍' },
  { name: 'Rohini', photo: 'img/t-rohini.webp', text:
    'I’m from Ranebennur. I’m a homemaker and a mother of a 3-year-old baby.\n.ನಿಮ್ಮ mentorship ಗೆ join ಆದ್ಮೇಲೆ skills ನ value ಏನು ಅನ್ನೋದು ಮಾತ್ರ ಅಲ್ಲ, “I understood my own value.” ❤️\nಒಬ್ಬ homemaker ಆಗಿದ್ದ ನಾನು ಕೂಡ independent ಆಗಿ ನನ್ನದೇ ಆದ identity create ಮಾಡಬಹುದು ಅನ್ನೋ confidence ನನಗೆ ಸಿಕ್ಕಿದೆ.\nThe best part is One time ನಲ್ಲಿ ನನಗೆ guidance ಬೇಕಿತ್ತು, but today, I’m able to guide others. ಈ ಬದಲಾವಣೆ ನನಗೆ ತುಂಬಾ special. Thank you so much for changing my mindset and helping me discover my potential. ❤️🙏' },
  { name: 'Mukta', photo: 'img/t-mukta.webp', text:
    'Uttarkannad district. recently BA Final Year ಓದುತ್ತಿದ್ದೇನೆ.\nನಾನು ಒಬ್ಬ Student ಆಗಿದ್ದು,\nನಿಮ್ಮ Guidance ನಿಂದ ನಾನು Digital Skills ಬಗ್ಗೆ ಹೊಸ ವಿಷಯಗಳನ್ನು ಕಲಿಯುವುದರ ಜೊತೆಗೆ, ಅವುಗಳನ್ನು ಹೇಗೆ ಬಳಸಬೇಕು ಎಂಬುದನ್ನೂ ಅರ್ಥಮಾಡಿಕೊಳ್ಳುತ್ತಿದ್ದೇನೆ. ಮೊದಲು ನನಗೆ ಕೆಲವು ವಿಷಯಗಳ ಬಗ್ಗೆ ಹೆಚ್ಚು ತಿಳಿದಿರಲಿಲ್ಲ. ಆದರೆ ಈಗ ಪ್ರತಿದಿನ ಹೊಸದನ್ನು ಕಲಿಯುವ ಆಸಕ್ತಿ ಮತ್ತು ನನ್ನ Skills ಅನ್ನು Improve ಮಾಡಿಕೊಳ್ಳುವ Confidence ಹೆಚ್ಚಾಗಿದೆ.\nನನ್ನಂತಹ Student ಗೆ Digital Skills ಕಲಿಯಲು ಮತ್ತು ನನ್ನ ಭವಿಷ್ಯಕ್ಕಾಗಿ ಹೊಸ ಅವಕಾಶಗಳನ್ನು ಕಂಡುಕೊಳ್ಳಲು ಸಹಾಯ ಮಾಡುತ್ತಿರುವುದಕ್ಕೆ ನಿಮಗೆ ಹೃತ್ಪೂರ್ವಕ ಧನ್ಯವಾದಗಳು.' },
  { name: 'Anjushree', photo: 'img/t-anjushree.webp', text:
    'I\'m a student from Devarahosahalli, Nelamangala Taluk, Bengaluru Rural District, Karnataka.\nMa’am, ನಿಮ್ಮ mentorship ನನ್ನ life ನಲ್ಲಿ ಒಂದು ದೊಡ್ಡ turning point. ನಿಮ್ಮ mentorship ಗೆ join ಆದ್ಮೇಲೆ skills ನ value ಏನು ಅನ್ನೋದು ಮಾತ್ರ ಅಲ್ಲ, ನನ್ನಲ್ಲಿರುವ potential ಏನು ಅನ್ನೋದನ್ನೂ ಅರ್ಥಮಾಡಿಕೊಂಡೆ❤️\nಒಬ್ಬ student ಆಗಿದ್ದ ನನಗೆ ಕೂಡ ಹೊಸ skills ಕಲಿತು, ನನ್ನದೇ ಆದ identity create ಮಾಡಬಹುದು ಅನ್ನೋ confidence ಸಿಕ್ಕಿದೆ. ನಿಮ್ಮ guidance ನಿಂದ ನನ್ನ mindset ಬದಲಾಗಿದೆ ಮತ್ತು ನನ್ನ goals ಬಗ್ಗೆ ಇನ್ನಷ್ಟು clarity ಸಿಕ್ಕಿದೆ.\nThe best part is, ma’am, ನಿಮ್ಮಿಂದ ಕಲಿಯುತ್ತಿರುವ skills ನನ್ನ future ಗೆ ತುಂಬಾ helpful aythu 👍' },
  { name: 'Preethi', photo: 'img/t-preethi.webp', text:
    'ಈ ಪ್ಲಾಟ್‌ಫಾರ್ಮ್‌ಗೆ ಜಾಯಿನ್ ಆಗಿದ್ದು ನನಗೆ ತುಂಬಾ ಖುಷಿಯಾಗಿದೆ.ನನ್ನ ಪ್ರಕಾರ ಇದು ಕೇವಲ ಒಂದು ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ಅಲ್ಲ, ನಮ್ಮ ಜೀವನದಲ್ಲಿ ಹೊಸ ಬದಲಾವಣೆ ತರುವಂತಹ ಒಂದು ಅತ್ಯುತ್ತಮ ವೇದಿಕೆ. 💯✨\nಈ ಪ್ಲಾಟ್‌ಫಾರ್ಮ್‌ಗೆ ಬಂದ ನಂತರ ನನ್ನ ಆತ್ಮವಿಶ್ವಾಸದ ಮಟ್ಟ ಹೆಚ್ಚಾಗಿದೆ. ನಾನು ಒಬ್ಬ ವಿದ್ಯಾರ್ಥಿನಿಯಾಗಿದ್ದರೂ, ನನ್ನದೇ ಆದ ಒಂದು ಗುರುತನ್ನು (Identity) ಸೃಷ್ಟಿಸಿಕೊಳ್ಳುವ ದಾರಿಯಲ್ಲಿ ಮುನ್ನಡೆಯುತ್ತಿದ್ದೇನೆ. 💪🏻❤️\nನಮ್ಮ ಕನಸುಗಳನ್ನು ನನಸು ಮಾಡಿಕೊಳ್ಳಲು, ನಮ್ಮ ಸಾಮರ್ಥ್ಯವನ್ನು ಗುರುತಿಸಿಕೊಳ್ಳಲು ಮತ್ತು ನಮ್ಮದೇ ಆದ ಗುರುತನ್ನು ಸೃಷ್ಟಿಸಿಕೊಳ್ಳಲು ಇಂತಹ ಅವಕಾಶ ಸಿಕ್ಕಿರುವುದು ನಿಜಕ್ಕೂ ಹೆಮ್ಮೆಯ ವಿಷಯ. ✨\nI am so happy and proud to be a part of this company! ❤️🫶🏻' },
  { name: 'Soumya', photo: 'img/t-soumya.webp', text:
    'As a housewife and mother, managing family responsibilities and taking care of my kids is an important part of my life. ಆದರೂ, ನನ್ನದೇ ಆದ ಗುರುತನ್ನು ಬೆಳೆಸಿಕೊಳ್ಳಬೇಕು, ಹೊಸ ಕೌಶಲ್ಯಗಳನ್ನು ಕಲಿಯಬೇಕು ಮತ್ತು ನನ್ನ ಭವಿಷ್ಯವನ್ನು ಉತ್ತಮಗೊಳಿಸಿಕೊಳ್ಳಬೇಕು ಎಂಬ ಆಸೆ ನನ್ನಲ್ಲಿತ್ತು.\nನನ್ನ ಈ ಕಲಿಕೆಯ ಪಯಣಕ್ಕೆ ಹೊಸ ದಿಕ್ಕು ನೀಡಿದವರು ನನ್ನ ಪ್ರೀತಿಯ mentor Vaishnavi Mam. ❤️ She guided me, motivated me, and encouraged me to believe in myself. ಅವರ ಮಾರ್ಗದರ್ಶನದಿಂದ, ಗೃಹಿಣಿಯಾಗಿದ್ದರೂ ಮತ್ತು ಮಕ್ಕಳ ಜವಾಬ್ದಾರಿಗಳನ್ನು ನಿಭಾಯಿಸುತ್ತಿದ್ದರೂ ನಮ್ಮ ಕನಸುಗಳನ್ನು ನನಸಾಗಿಸಿಕೊಳ್ಳಲು ಸಾಧ್ಯ ಎಂಬ ನಂಬಿಕೆ ನನ್ನಲ್ಲಿ ಮೂಡಿತು.' },
  { name: 'Sushma', photo: 'img/t-sushma.webp', text:
    'From Bagalkot am a homemaker.  nam ಕನ್ನಡ mentorship ಅವ್ರ ಕೆಳಗಡೆ ನಾನು join ಆದ್ಮೇಲೆ ನಂಬಿಕೆ ಬಂತು. ಆಮೇಲೆ everyday am learned so much skills and be  independent. nimma ಒಂದು possitive guid ನಮಗೆ ಸ್ಫೂರ್ತಿ ಮತ್ತು ಧೈರ್ಯ. ನಿಮ್ಮ ಒಂದು mentorship nange ತುಂಬಾ help agide ತುಂಬಾ ಕಲ್ತಿದೀನಿ thank you so much your and rachana mam guidence 🙏🏻❤️✨' },
  { name: 'Kirtana', photo: 'img/t-kirtana.webp', text:
    'ಈ ಪ್ಲಾಟ್‌ಫಾರ್ಮ್‌ಗೆ ಜಾಯಿನ್ ಆಗಿದ್ದು ನನಗೆ ತುಂಬಾ ಖುಷಿಯಾಗಿದೆ.ನನ್ನ ಪ್ರಕಾರ ಇದು ಕೇವಲ ಒಂದು ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ಅಲ್ಲ, ನಮ್ಮ ಜೀವನದಲ್ಲಿ ಹೊಸ ಬದಲಾವಣೆ ತರುವಂತಹ ಒಂದು ಅತ್ಯುತ್ತಮ ವೇದಿಕೆ. 💯✨\nಈ ಪ್ಲಾಟ್‌ಫಾರ್ಮ್‌ಗೆ ಬಂದ ನಂತರ ನನ್ನ ಆತ್ಮವಿಶ್ವಾಸದ ಮಟ್ಟ ಹೆಚ್ಚಾಗಿದೆ. ನಾನು ಒಬ್ಬ ವಿದ್ಯಾರ್ಥಿನಿಯಾಗಿದ್ದರೂ, ನನ್ನದೇ ಆದ ಒಂದು ಗುರುತನ್ನು (Identity) ಸೃಷ್ಟಿಸಿಕೊಳ್ಳುವ ದಾರಿಯಲ್ಲಿ ಮುನ್ನಡೆಯುತ್ತಿದ್ದೇನೆ. 💪🏻❤️\nನಮ್ಮ ಕನಸುಗಳನ್ನು ನನಸು ಮಾಡಿಕೊಳ್ಳಲು, ನಮ್ಮ ಸಾಮರ್ಥ್ಯವನ್ನು ಗುರುತಿಸಿಕೊಳ್ಳಲು ಮತ್ತು ನಮ್ಮದೇ ಆದ ಗುರುತನ್ನು ಸೃಷ್ಟಿಸಿಕೊಳ್ಳಲು ಇಂತಹ ಅವಕಾಶ ಸಿಕ್ಕಿರುವುದು ನಿಜಕ್ಕೂ ಹೆಮ್ಮೆಯ ವಿಷಯ. ✨\nI am so happy and proud to be a part of this company! ❤️🫶🏻' },
]

export const TERMS = {
  intro: [
    'Crafted Skills is a Karnataka-based online skills training company committed to helping housewives, aspiring entrepreneurs, and individuals develop practical skills and work towards building their dreams from home. Our courses are designed to support learning, creativity, and skill development.',
    'By purchasing or enrolling in any course offered by Crafted Skills, you agree to the following Terms & Conditions.',
  ],
  sections: [
    { h: '1. Course Enrollment and Payment', list: [
      'Students must complete the applicable course payment before receiving access to the purchased course.',
      'Course prices, offers, and package details may change from time to time.',
      'Special offers and discounts are subject to the conditions communicated at the time of purchase.',
    ] },
    { h: '2. 24-Hour Refund Policy', list: [
      'Students may request a refund within 24 hours of the original payment time.',
      'Refund requests must be submitted through the official contact channel provided by Crafted Skills, along with proof of payment and enrollment details.',
      'Refund requests will be reviewed and processed in accordance with the stated policy and applicable consumer protection laws.',
      'After the 24-hour period, refunds will not ordinarily be available, except where required by applicable law or where a refund is otherwise agreed to by Crafted Skills.',
      'Approved refunds will be returned through the original payment method wherever possible. The time taken for the amount to reflect may depend on the payment provider or bank.',
    ], note: 'Important: Please review the course details, package inclusions, and terms before purchasing. This refund policy does not limit any rights you may have under applicable law.' },
    { h: '3. Course Access and Usage', list: [
      'Course access is intended for the enrolled student only.',
      'Sharing, reselling, distributing, recording, or copying course materials without written permission is prohibited.',
      'Crafted Skills may suspend access in cases of unauthorized sharing, fraud, or misuse, subject to applicable law.',
    ] },
    { h: '4. Guidance and Student Support', list: [
      'Crafted Skills aims to provide learning guidance and support to help students develop their skills.',
      'The availability, format, and duration of support may vary depending on the course or package purchased.',
      'Students are responsible for attending training, practising the lessons, and applying what they learn.',
    ] },
    { h: '5. No Guaranteed Income', list: [
      'Our courses are intended to provide education and skill development.',
      'We do not guarantee any specific income, sales, employment, business growth, or financial results.',
      'Individual results depend on factors such as effort, consistency, skill development, market conditions, and the student’s application of the training.',
    ] },
    { h: '6. Intellectual Property', text: 'All course materials, videos, documents, graphics, logos, and other learning resources provided by Crafted Skills are protected by applicable intellectual property laws. They may not be copied, republished, or commercially distributed without permission.' },
    { h: '7. Student Conduct', text: 'Students are expected to communicate respectfully with trainers and other learners. Fraudulent activity, harassment, unauthorized sharing of materials, or misuse of the platform may result in restricted access, subject to applicable law.' },
    { h: '8. Privacy', text: 'Personal information collected during enrollment or support interactions will be handled in accordance with our Privacy Policy and applicable data protection laws.' },
    { h: '9. Changes to These Terms', text: 'Crafted Skills may update these Terms & Conditions when necessary. Updated terms will be published on our website with the revised date.' },
    { h: '10. Contact Us', text: 'For course-related questions, refund requests, or support, please contact Crafted Skills through the official contact details published on our website.' },
  ],
  outro: 'By enrolling in a course, you acknowledge that you have read and understood these Terms & Conditions.',
  updated: 'Last updated: 16 October 2026',
}

export const FAQ = [
  { q: 'What is Crafted Skills?', a: ABOUT.intro[0] },
  { q: 'Who can join the courses?', a: 'Homemakers, students & beginners, working professionals and aspiring entrepreneurs. ' + WHY[1].d },
  { q: 'Are the classes in Kannada?', a: 'Yes. ' + ABOUT.intro[1] },
  { q: 'Is it Crafted Skills or CraftedSkills?', a: 'Both — Crafted Skills is also written CraftedSkills. Our official website is craftedskills.in.' },
]

// Draft affiliate terms written for the client to approve (Dec 2026)
export const AFF_TERMS = {
  updated: 'Last updated: December 2026',
  intro: [
    'These Affiliate Terms apply to everyone who joins the Crafted Skills Affiliate Program. Crafted Skills is run by CraftedSkills, a sole proprietorship based in Kodagu, Karnataka.',
    'By submitting the Become an Affiliate form, you agree to these terms.',
  ],
  sections: [
    { h: '1. Who can join', list: [
      'You must be 15 years or older.',
      'If you are 15 to 17 years old, you join with your parent’s or guardian’s permission, using their Aadhaar card. Your parent or guardian is responsible for your account.',
      'You must give your real name, photo, Aadhaar card and bank details. Every application is checked by the Crafted Skills team before approval.',
      'Buying a course does not make you an affiliate. Only approved applicants become affiliates.',
    ] },
    { h: '2. Your affiliate link', list: [
      'After approval you get your own link with your name. Courses can be bought only through an affiliate link.',
      'When someone opens your link, their purchase within 30 days counts for you. If they open another affiliate’s link later, the last link opened gets the sale.',
      'Affiliates must buy courses like everyone else. You do not earn commission on your own purchase.',
    ] },
    { h: '3. Commission', list: [
      'You earn 60% of the amount the buyer pays, including GST, for every sale made through your link.',
      'If a buyer gets a refund under the 24-hour refund policy, the commission for that sale is cancelled.',
      'There is no commission on second-level sales (people your buyers or other affiliates bring).',
    ] },
    { h: '4. Payouts', list: [
      'Crafted Skills pays your commission every 15 days to the bank account or UPI ID you submitted.',
      'Commission becomes payable after the 24-hour refund window of each sale ends.',
      'To change your bank details, contact Crafted Skills. New details are verified again before the next payout.',
      'Payouts may be subject to taxes deducted as required by law.',
    ] },
    { h: '5. How to promote', list: [
      'Share only true information about Crafted Skills and its courses. Do not promise jobs, incomes or results.',
      'Do not spam people, add them to groups without permission, or pretend to be Crafted Skills or its founders.',
      'Do not offer your own discounts, cashback or refunds. Only official Crafted Skills coupons are valid.',
    ] },
    { h: '6. Leaderboard', text: 'Approved affiliates appear on the leaderboard with their name, photo, rank and earnings. The leaderboard is visible to all affiliates and the Crafted Skills team.' },
    { h: '7. Pausing or closing an account', text: 'Crafted Skills may pause or close an affiliate account for fake documents, misleading promotion, spam or fraud. Commission from fraudulent or refunded sales is not paid. You can stop being an affiliate at any time by contacting us.' },
    { h: '8. Your data', text: 'Your Aadhaar card and bank details are stored privately and are seen only by the Crafted Skills team, only to verify you and pay you.' },
    { h: '9. Changes', text: 'Crafted Skills may update these terms. Important changes will be shared with affiliates before they apply.' },
  ] as { h: string; list?: string[]; text?: string; note?: string }[],
  outro: 'Questions? Call or WhatsApp +91 9008017290, or email hello.Craftedskills@gmail.com.',
}

// Policy pages Razorpay asks for (drafted Dec 2026 for the client to approve)
type Doc = { title: string; desc: string; updated: string; intro: string[]; sections: { h: string; list?: string[]; text?: string; note?: string }[]; outro: string }
const CONTACT_LINE = 'Contact us: call or WhatsApp +91 9008017290, or email hello.Craftedskills@gmail.com.'
export const POLICIES: Record<string, Doc> = {
  privacy: {
    title: 'Privacy Policy', desc: 'How Crafted Skills collects, uses and protects your personal information.', updated: 'Last updated: December 2026',
    intro: ['This Privacy Policy explains how CraftedSkills (sole proprietorship), which runs Crafted Skills and craftedskills.in, collects, uses, stores and protects your personal information, in line with the Digital Personal Data Protection Act, 2023 and other applicable Indian laws.'],
    sections: [
      { h: '1. Information we collect', list: [
        'Students: name, email address, mobile number, the courses you buy, your learning progress and certificates.',
        'Affiliates: name, age, mobile number, town or city, photo, Aadhaar card (or a parent’s Aadhaar card for applicants aged 15 to 17), bank account number, IFSC and UPI ID.',
        'Payments: payments are processed by Razorpay. We receive the payment status and reference, not your full card or bank login details.',
        'Usage: basic technical information such as device type and pages visited, used to keep the website working and secure.',
      ] },
      { h: '2. How we use it', list: [
        'To create your account, give you access to the courses you buy, and send receipts and login details.',
        'To verify affiliates, track sales made through affiliate links, and pay commission.',
        'To answer your questions and give student support.',
        'To prevent fraud, misuse and unauthorized sharing of course content.',
      ] },
      { h: '3. Aadhaar and bank details', text: 'Affiliate Aadhaar cards and bank details are stored privately and can be seen only by the Crafted Skills team. They are used only to verify the affiliate and to pay commission. We never show them on the website or share them for marketing.' },
      { h: '4. Who we share it with', list: [
        'Razorpay, to process payments and refunds.',
        'Our secure hosting, database, email and video-streaming providers, only as needed to run the service.',
        'Government or law-enforcement authorities when required by law.',
        'We do not sell your personal information.',
      ] },
      { h: '5. What other users can see', text: 'Approved affiliates appear on the affiliate leaderboard with their name, photo, rank and earnings. The leaderboard is visible only to affiliates and the Crafted Skills team.' },
      { h: '6. How long we keep it', text: 'We keep your information for as long as your account is active and as long as needed for tax, accounting and legal purposes. Affiliate documents of rejected applications are deleted when they are no longer needed.' },
      { h: '7. Your rights', list: [
        'You can ask to see, correct or update your personal information.',
        'You can ask us to delete your account and information, except what we must keep by law.',
        'You can withdraw consent; this may mean we can no longer give you access or pay commission.',
        'Parents or guardians can make these requests for applicants under 18.',
      ] },
      { h: '8. Security', text: 'We use secure connections (HTTPS), access controls and private storage to protect your information. No system is completely secure, so please keep your login details safe and do not share them.' },
      { h: '9. Contact and grievances', text: 'For any privacy question, request or complaint, contact us at hello.Craftedskills@gmail.com or +91 9008017290. Address: Hundi, Gattadhala Post, Badaga Banangala, Virajpet Taluk, Kodagu District, Karnataka – 571253.' },
    ],
    outro: 'We may update this policy when needed. The updated policy will be published on this page with the revised date.',
  },
  refund: {
    title: 'Refund & Cancellation Policy', desc: 'Crafted Skills 24-hour refund policy.', updated: 'Last updated: December 2026',
    intro: ['Crafted Skills courses are digital and are available in your dashboard right after payment. Please read the course details before buying.'],
    sections: [
      { h: '1. 24-hour refund window', list: [
        'Students may request a refund within 24 hours of the original payment time.',
        'Refund requests must be submitted through the official contact channel provided by Crafted Skills, along with proof of payment and enrollment details.',
        'After the 24-hour period, refunds will not ordinarily be available, except where required by applicable law or where a refund is otherwise agreed to by Crafted Skills.',
      ] },
      { h: '2. How refunds are paid', list: [
        'Approved refunds will be returned through the original payment method wherever possible.',
        'Once approved, refunds are usually started within 5–7 working days. The time taken for the amount to reflect may depend on the payment provider or bank.',
        'Course access is removed when a refund is approved.',
      ] },
      { h: '3. Cancellation', text: 'Because courses are delivered instantly online, an order cannot be cancelled after payment except through the 24-hour refund policy above.' },
      { h: '4. Failed or double payments', text: 'If money was taken from your account but the course did not appear, or you were charged twice, contact us with the payment reference. We will either give you access or refund the extra amount.' },
    ],
    outro: CONTACT_LINE,
  },
  delivery: {
    title: 'Delivery Policy', desc: 'How Crafted Skills courses are delivered.', updated: 'Last updated: December 2026',
    intro: ['Crafted Skills sells online video courses. Nothing is shipped to your address.'],
    sections: [
      { h: '1. Instant online access', list: [
        'After a successful payment, the course bundle appears in your Crafted Skills dashboard immediately.',
        'You also receive a receipt and your login details by email.',
        'Courses marked “Coming Soon” are added to your dashboard as soon as they are released, at no extra cost.',
      ] },
      { h: '2. Access period', text: 'Course access is lifetime for the enrolled student, subject to the Terms and Conditions.' },
      { h: '3. Problems with access', text: 'If the course does not appear within 30 minutes of payment, contact us with your payment reference and we will fix it.' },
    ],
    outro: CONTACT_LINE,
  },
}
