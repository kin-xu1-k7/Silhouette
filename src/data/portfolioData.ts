export interface GalleryItem {
  id: string;
  title: string;
  category: 'photography' | 'artwork';
  imageUrl: string;
  alt: string;
  subtitle: string;
}

export const PDF_ASSETS = {
  heroPortrait: '/assets/pdf/hero_portrait.png',
  deskStrip: '/assets/pdf/desk_strip.jpg',
  studioBg: '/assets/pdf/studio_bg.jpg',
  contactBg: '/assets/pdf/contact_bg.jpg',
} as const;

export const PROFILE = {
  name: 'Kingshuk Majee',
  email: 'kingshukmajee@gmail.com',
  kicker: 'LOST IN MY OWN FLOW WITH THE THINGS I LOVE TO DO THE MOST.',
  heroWord: 'PORTFOLIO',
  storyTitle: 'My story',
  storyBody:
    'A Computer Science Student with too many hobbies who believes growth happens at the intersection of logic, creativity, and discipline.',
  storyMantra: 'one program, one sketch, one photograph, one match, one lesson at a time',
  proudTitle: 'A few things I’m proud of',
  proudSubtitle: 'Those are :',
  projectsTitle: 'PROJECTS',
  projectsDescription: 'Projects which I have worked on.',
  projectsCta: 'View Projects',
  hobbiesTitle: 'HOBBIES',
  hobbiesDescription: 'Some works which I did passionately.',
  hobbiesCta: 'View Works',
  studioTitle: 'STUDIO',
  studioKicker: ['STORIES', 'CAPTURED', 'BY', 'VISUALS'],
  studioTagline: 'A ROOM OF SHOWCASING THE ART OF LIFE',
  studioCta: 'ENTER',
  contactHeadingLines: ['Let’s create', 'something', 'together'],
  contactSubtitle: 'For Collaborations. Let’s Talk. Message me & Work Together',
  socials: [
    { label: 'Instagram', href: 'https://www.instagram.com/ars_.imag._o/' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/kingshuk-majee-90527a2a7' },
    { label: 'Pinterest', href: 'https://www.pinterest.com/kinxuk/' },
    { label: 'GitHub', href: 'https://github.com/kin-xu1-k7' },
  ],
};

export const CODING_HANDLES = {
  github: 'kin-xu1-k7',
  githubUrl: 'https://github.com/kin-xu1-k7',
  leetcode: 'kinsu_u',
  leetcodeUrl: 'https://leetcode.com/u/kinsu_u/',
  pinterest: 'kinxuk',
  pinterestUrl: 'https://www.pinterest.com/kinxuk/',
} as const;

export interface SkillGroup {
  label: string;
  items: string[];
}

export const SKILL_GROUPS: SkillGroup[] = [
  {
    label: 'Languages',
    items: ['Java', 'C', 'Python', 'JavaScript', 'SQL'],
  },
  {
    label: 'Frameworks & Tools',
    items: [
      'Spring Boot',
      'React.js',
      'Django',
      'Docker',
      'Docker Compose',
      'Redis',
      'Git',
      'GitHub',
      'Maven',
    ],
  },
  {
    label: 'Databases',
    items: ['PostgreSQL', 'MySQL', 'PL/SQL'],
  },
  {
    label: 'Concepts',
    items: [
      'Data Structures & Algorithms',
      'Object-Oriented Programming',
      'RDBMS',
      'REST APIs',
      'Distributed Systems',
      'Idempotency',
      'Rate Limiting',
      'Integration Testing',
    ],
  },
  {
    label: 'Other',
    items: [
      'Full-Stack Development',
      'Backend Development',
      'Front-End Development',
      'UI/UX Design',
    ],
  },
  {
    label: 'Creative & Hobbies',
    items: ['Fine Arts', 'Visual Creatives'],
  },
];

/**
 * Default 8 gallery fallback tiles used when live Pinterest pins are unavailable.
 */
export const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'statue',
    title: 'Archway Sculpture',
    category: 'photography',
    imageUrl: '/assets/pdf/gallery_1.jpg',
    alt: 'Classical carved statue illuminated inside a dark archway niche',
    subtitle: 'Photography · Light & Shadow',
  },
  {
    id: 'canopy',
    title: 'Canopy Branches',
    category: 'photography',
    imageUrl: '/assets/pdf/gallery_2.jpg',
    alt: 'Upward photograph of interlaced tree branches against a pale sky',
    subtitle: 'Photography · Nature Study',
  },
  {
    id: 'pandal',
    title: 'Festival Chandeliers',
    category: 'photography',
    imageUrl: '/assets/pdf/gallery_3.jpg',
    alt: 'Glowing chandeliers inside a Durga Puja pandal hall',
    subtitle: 'Photography · Evening Culture',
  },
  {
    id: 'dark-horse',
    title: 'Dark Stallion',
    category: 'artwork',
    imageUrl: '/assets/pdf/gallery_5.jpg',
    alt: 'Acrylic painting of a rearing dark horse signed by Kingshuk',
    subtitle: 'Painting · Acrylic on Canvas',
  },
  {
    id: 'cat',
    title: 'Street Cat Portrait',
    category: 'photography',
    imageUrl: '/assets/pdf/gallery_4.jpg',
    alt: 'Tabby cat resting against a painted white curb near green leaves',
    subtitle: 'Photography · Street Candid',
  },
  {
    id: 'golden-horse',
    title: 'Golden Horse Portrait',
    category: 'artwork',
    imageUrl: '/assets/pdf/gallery_8.jpg',
    alt: 'Portrait painting of a chestnut and white horse on a dark canvas signed by Kingshuk',
    subtitle: 'Painting · Acrylic on Canvas',
  },
  {
    id: 'songbird',
    title: 'Songbird Study',
    category: 'artwork',
    imageUrl: '/assets/pdf/gallery_7.jpg',
    alt: 'Painting of a blue and ochre songbird perched on a branch signed by Kingshuk',
    subtitle: 'Painting · Acrylic on Canvas',
  },
  {
    id: 'goddess-sketch',
    title: 'Goddess Eye Sketch',
    category: 'artwork',
    imageUrl: '/assets/pdf/gallery_6.jpg',
    alt: 'Detailed graphite and ink sketch of a goddess face with pencils beside it',
    subtitle: 'Drawing · Graphite & Ink',
  },
];
