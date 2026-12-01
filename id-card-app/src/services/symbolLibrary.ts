import type { IdSymbol, SymbolCategory } from '@/types/symbols';

export const SYMBOL_CATEGORIES: { id: SymbolCategory; label: string }[] = [
  { id: 'all', label: 'All Symbols' },
  { id: 'dividers', label: 'Dividers & Lines' },
  { id: 'contact', label: 'Contact & Location' },
  { id: 'identity', label: 'ID, Profile & Family' },
  { id: 'education', label: 'Education & Academic' },
  { id: 'security', label: 'Security & Access' },
  { id: 'medical', label: 'Medical & Health' },
  { id: 'shapes', label: 'Shapes & Badges' },
  { id: 'office', label: 'Office & Admin' },
  { id: 'transport', label: 'Transport & Fleet' },
  { id: 'custom', label: 'My Custom Symbols' },
];

export const ID_SYMBOLS: IdSymbol[] = [
  // ==========================================
  // 1. DIVIDERS & ORNAMENTAL LINES
  // ==========================================
  {
    id: 'div_sharp_diamond',
    name: 'Sharp Diamond Center Line',
    category: 'dividers',
    tags: ['divider', 'line', 'diamond', 'sharp', 'pointed', 'separator', 'ornament'],
    viewBoxWidth: 100,
    viewBoxHeight: 20,
    defaultWidthMm: 50,
    defaultHeightMm: 4,
    svgPath: 'M 0 10 L 42 8.5 L 50 3 L 58 8.5 L 100 10 L 58 11.5 L 50 17 L 42 11.5 Z',
  },
  {
    id: 'div_spearhead_double',
    name: 'Double-Pointed Spear Divider',
    category: 'dividers',
    tags: ['divider', 'spear', 'sharp', 'double', 'pointed', 'horizontal', 'line'],
    viewBoxWidth: 100,
    viewBoxHeight: 20,
    defaultWidthMm: 50,
    defaultHeightMm: 3,
    svgPath: 'M 0 10 L 10 6.5 L 90 6.5 L 100 10 L 90 13.5 L 10 13.5 Z',
  },
  {
    id: 'div_rhombus_tips',
    name: 'Rhombus-Tipped Accent Line',
    category: 'dividers',
    tags: ['divider', 'rhombus', 'diamond', 'tips', 'sharp', 'bar', 'rule'],
    viewBoxWidth: 100,
    viewBoxHeight: 20,
    defaultWidthMm: 55,
    defaultHeightMm: 4,
    svgPath:
      'M 0 10 L 6 5 L 12 10 L 6 15 Z M 15 9 L 85 9 L 85 11 L 15 11 Z M 88 10 L 94 5 L 100 10 L 94 15 Z',
  },
  {
    id: 'div_star_center',
    name: 'Star-Centered Formal Divider',
    category: 'dividers',
    tags: ['divider', 'star', 'formal', 'certificate', 'line', 'award'],
    viewBoxWidth: 100,
    viewBoxHeight: 20,
    defaultWidthMm: 55,
    defaultHeightMm: 5,
    svgPath:
      'M 0 10 L 42 9.5 L 42 10.5 L 0 10.5 Z M 58 9.5 L 100 9.5 L 100 10.5 L 58 10.5 Z M 50 3 L 52.5 8 L 58 8.8 L 54 12.5 L 55 18 L 50 15.2 L 45 18 L 46 12.5 L 42 8.8 L 47.5 8 Z',
  },
  {
    id: 'div_tapered_arrow_bar',
    name: 'Tapered Double Arrow Bar',
    category: 'dividers',
    tags: ['divider', 'arrow', 'bar', 'tapered', 'pointed', 'double'],
    viewBoxWidth: 100,
    viewBoxHeight: 20,
    defaultWidthMm: 50,
    defaultHeightMm: 3.5,
    svgPath:
      'M 0 10 L 12 4 L 9 9 L 91 9 L 88 4 L 100 10 L 88 16 L 91 11 L 9 11 L 12 16 Z',
  },
  {
    id: 'div_dots_flourish',
    name: 'Three-Diamond Certificate Rule',
    category: 'dividers',
    tags: ['divider', 'three', 'diamond', 'flourish', 'line', 'certificate'],
    viewBoxWidth: 100,
    viewBoxHeight: 20,
    defaultWidthMm: 50,
    defaultHeightMm: 4,
    svgPath:
      'M 0 10 L 35 9.5 L 35 10.5 L 0 10.5 Z M 65 9.5 L 100 9.5 L 100 10.5 L 65 10.5 Z M 42 10 L 45 7 L 48 10 L 45 13 Z M 48 10 L 51 6 L 54 10 L 51 14 Z M 54 10 L 57 7 L 60 10 L 57 13 Z',
  },
  {
    id: 'div_graduated_bars',
    name: 'Graduated Modern Bar Divider',
    category: 'dividers',
    tags: ['divider', 'modern', 'stripes', 'bars', 'separator'],
    viewBoxWidth: 100,
    viewBoxHeight: 20,
    defaultWidthMm: 45,
    defaultHeightMm: 3,
    svgPath:
      'M 2 8.5 L 20 8.5 L 20 11.5 L 2 11.5 Z M 24 8 L 76 8 L 76 12 L 24 12 Z M 80 8.5 L 98 8.5 L 98 11.5 L 80 11.5 Z',
  },
  {
    id: 'div_wing_left_sharp',
    name: 'Left Sharp Wing Line (Before Title)',
    category: 'dividers',
    tags: ['divider', 'wing', 'left', 'sharp', 'pointed', 'title', 'heading', 'text', 'line'],
    viewBoxWidth: 60,
    viewBoxHeight: 10,
    defaultWidthMm: 25,
    defaultHeightMm: 2.5,
    svgPath: 'M 0 5 L 8 2.5 L 60 4 L 60 6 L 8 7.5 Z',
  },
  {
    id: 'div_wing_right_sharp',
    name: 'Right Sharp Wing Line (After Title)',
    category: 'dividers',
    tags: ['divider', 'wing', 'right', 'sharp', 'pointed', 'title', 'heading', 'text', 'line'],
    viewBoxWidth: 60,
    viewBoxHeight: 10,
    defaultWidthMm: 25,
    defaultHeightMm: 2.5,
    svgPath: 'M 0 4 L 52 2.5 L 60 5 L 52 7.5 L 0 6 Z',
  },
  {
    id: 'div_wing_left_ornamental',
    name: 'Left Wing Rule with Dot & Spear',
    category: 'dividers',
    tags: ['divider', 'wing', 'left', 'spear', 'dot', 'ornament', 'heading', 'title'],
    viewBoxWidth: 60,
    viewBoxHeight: 10,
    defaultWidthMm: 25,
    defaultHeightMm: 3,
    svgPath:
      'M 0 5 L 6 3 L 46 4.2 L 46 5.8 L 6 7 Z M 52 5 C 52 3.9 52.9 3 54 3 C 55.1 3 56 3.9 56 5 C 56 6.1 55.1 7 54 7 C 52.9 7 52 6.1 52 5 Z',
  },
  {
    id: 'div_wing_right_ornamental',
    name: 'Right Wing Rule with Dot & Spear',
    category: 'dividers',
    tags: ['divider', 'wing', 'right', 'spear', 'dot', 'ornament', 'heading', 'title'],
    viewBoxWidth: 60,
    viewBoxHeight: 10,
    defaultWidthMm: 25,
    defaultHeightMm: 3,
    svgPath:
      'M 4 5 C 4 3.9 4.9 3 6 3 C 7.1 3 8 3.9 8 5 C 8 6.1 7.1 7 6 7 C 4.9 7 4 6.1 4 5 Z M 14 4.2 L 54 3 L 60 5 L 54 7 L 14 5.8 Z',
  },
  {
    id: 'div_vertical_rule',
    name: 'Vertical Column Separator (|)',
    category: 'dividers',
    tags: ['divider', 'vertical', 'column', 'separator', 'bar', 'field', 'split', 'dob', 'admno'],
    viewBoxWidth: 10,
    viewBoxHeight: 60,
    defaultWidthMm: 2,
    defaultHeightMm: 12,
    svgPath: 'M 4 0 L 6 0 L 6 60 L 4 60 Z',
  },
  {
    id: 'div_vertical_diamond',
    name: 'Vertical Diamond Center Separator',
    category: 'dividers',
    tags: ['divider', 'vertical', 'diamond', 'separator', 'field', 'split', 'column'],
    viewBoxWidth: 14,
    viewBoxHeight: 60,
    defaultWidthMm: 3,
    defaultHeightMm: 14,
    svgPath:
      'M 6 0 L 8 0 L 8 26 L 6 26 Z M 7 26 L 12 30 L 7 34 L 2 30 Z M 6 34 L 8 34 L 8 60 L 6 60 Z',
  },
  {
    id: 'div_field_ledger_line',
    name: 'Field Ledger Divider Line (Horizontal Rule)',
    category: 'dividers',
    tags: ['divider', 'horizontal', 'field', 'line', 'ledger', 'row', 'rule', 'underline'],
    viewBoxWidth: 100,
    viewBoxHeight: 4,
    defaultWidthMm: 60,
    defaultHeightMm: 1,
    svgPath: 'M 0 1.5 L 100 1.5 L 100 2.5 L 0 2.5 Z',
  },

  // ==========================================
  // 2. CONTACT, PHONE, WEB & LOCATION
  // ==========================================
  {
    id: 'cnt_phone_classic',
    name: 'Telephone Receiver',
    category: 'contact',
    tags: ['phone', 'telephone', 'call', 'contact', 'hotline'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 8,
    svgPath:
      'M 6.62 10.79 C 8.06 13.62 10.38 15.94 13.21 17.38 L 15.41 15.18 C 15.69 14.9 16.08 14.82 16.43 14.93 C 17.55 15.3 18.75 15.5 20 15.5 C 20.55 15.5 21 15.95 21 16.5 L 21 20 C 21 20.55 20.55 21 20 21 C 10.61 21 3 13.39 3 4 C 3 3.45 3.45 3 4 3 L 7.5 3 C 8.05 3 8.5 3.45 8.5 4 C 8.5 5.25 8.7 6.45 9.07 7.57 C 9.18 7.92 9.1 8.31 8.82 8.59 L 6.62 10.79 Z',
  },
  {
    id: 'cnt_mobile_smart',
    name: 'Smartphone Mobile',
    category: 'contact',
    tags: ['mobile', 'cell', 'smartphone', 'phone', 'contact'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 7,
    defaultHeightMm: 9,
    svgPath:
      'M 17 1.01 L 7 1 C 5.9 1 5 1.9 5 3 L 5 21 C 5 22.1 5.9 23 7 23 L 17 23 C 18.1 23 19 22.1 19 21 L 19 3 C 19 1.9 18.1 1.01 17 1.01 Z M 17 19 L 7 19 L 7 5 L 17 5 L 17 19 Z M 12 21.5 C 11.17 21.5 10.5 20.83 10.5 20 C 10.5 19.17 11.17 18.5 12 18.5 C 12.83 18.5 13.5 19.17 13.5 20 C 13.5 20.83 12.83 21.5 12 21.5 Z',
  },
  {
    id: 'cnt_mail_envelope',
    name: 'Mail Envelope',
    category: 'contact',
    tags: ['email', 'mail', 'envelope', 'message', 'inbox'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 9,
    defaultHeightMm: 7,
    svgPath:
      'M 20 4 L 4 4 C 2.9 4 2.01 4.9 2.01 6 L 2 18 C 2 19.1 2.9 20 4 20 L 20 20 C 21.1 20 22 19.1 22 18 L 22 6 C 22 4.9 21.1 4 20 4 Z M 20 8 L 12 13 L 4 8 L 4 6 L 12 11 L 20 6 L 20 8 Z',
  },
  {
    id: 'cnt_location_pin',
    name: 'Map Location Pin',
    category: 'contact',
    tags: ['location', 'map', 'pin', 'marker', 'address', 'place', 'gps'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 7,
    defaultHeightMm: 9,
    svgPath:
      'M 12 2 C 8.13 2 5 5.13 5 9 C 5 14.25 12 22 12 22 C 12 22 19 14.25 19 9 C 19 5.13 15.87 2 12 2 Z M 12 11.5 C 10.62 11.5 9.5 10.38 9.5 9 C 9.5 7.62 10.62 6.5 12 6.5 C 13.38 6.5 14.5 7.62 14.5 9 C 14.5 10.38 13.38 11.5 12 11.5 Z',
  },
  {
    id: 'cnt_globe_web',
    name: 'Globe Website',
    category: 'contact',
    tags: ['globe', 'web', 'internet', 'website', 'url', 'portal'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 8,
    svgPath:
      'M 12 2 C 6.48 2 2 6.48 2 12 C 2 17.52 6.48 22 12 22 C 17.52 22 22 17.52 22 12 C 22 6.48 17.52 2 12 2 Z M 11 19.93 C 7.05 19.44 4 16.08 4 12 C 4 11.38 4.08 10.79 4.21 10.21 L 9 15 L 9 16 C 9 17.1 9.9 18 11 18 L 11 19.93 Z M 17.9 17.39 C 17.64 16.58 16.9 16 16 16 L 15 16 L 15 13 C 15 12.45 14.55 12 14 12 L 8 12 L 8 10 L 10 10 C 10.55 10 11 9.55 11 9 L 11 7 L 13 7 C 14.1 7 15 6.1 15 5 L 15 4.59 C 17.93 5.78 20 8.65 20 12 C 20 14.08 19.2 15.97 17.9 17.39 Z',
  },
  {
    id: 'cnt_home_address',
    name: 'Home Address',
    category: 'contact',
    tags: ['home', 'house', 'address', 'residence', 'domicile'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 8,
    svgPath:
      'M 10 20 L 10 14 L 14 14 L 14 20 L 19 20 L 19 12 L 22 12 L 12 3 L 2 12 L 5 12 L 5 20 Z',
  },
  {
    id: 'cnt_whatsapp_chat',
    name: 'WhatsApp / Chat Bubble',
    category: 'contact',
    tags: ['whatsapp', 'chat', 'message', 'social', 'mobile'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 8,
    svgPath:
      'M 20 2 H 4 C 2.9 2 2 2.9 2 4 V 22 L 6 18 H 20 C 21.1 18 22 17.1 22 16 V 4 C 22 2.9 21.1 2 20 2 Z M 7 9 H 17 V 11 H 7 Z M 7 13 H 14 V 15 H 7 Z',
  },

  // ==========================================
  // 3. EDUCATION & ACADEMIC
  // ==========================================
  {
    id: 'edu_grad_cap',
    name: 'Graduation Cap (Mortarboard)',
    category: 'education',
    tags: ['graduation', 'cap', 'mortarboard', 'degree', 'student', 'academic', 'alumni'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 10,
    defaultHeightMm: 7,
    svgPath:
      'M 12 3 L 1 9 L 12 15 L 21 10.09 V 17 H 23 V 9 L 12 3 Z M 5 13.18 V 17.18 C 5 19.84 8.13 22 12 22 C 15.87 22 19 19.84 19 17.18 V 13.18 L 12 17 L 5 13.18 Z',
  },
  {
    id: 'edu_open_book',
    name: 'Open Textbook',
    category: 'education',
    tags: ['book', 'open', 'textbook', 'library', 'study', 'course', 'reading'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 10,
    defaultHeightMm: 8,
    svgPath:
      'M 21 5 C 19.89 4.65 18.67 4.5 17.5 4.5 C 15.55 4.5 13.45 4.9 12 6 C 10.55 4.9 8.45 4.5 6.5 4.5 C 4.55 4.5 2.45 4.9 1 6 V 20.65 C 1 20.9 1.25 21.15 1.5 21.15 C 1.6 21.15 1.65 21.1 1.75 21.1 C 3.1 20.45 5.05 20 6.5 20 C 8.45 20 10.55 20.4 12 21.5 C 13.35 20.65 15.8 20 17.5 20 C 19.15 20 20.85 20.3 22.25 21.05 C 22.35 21.1 22.4 21.1 22.5 21.1 C 22.75 21.1 23 20.85 23 20.6 V 6 C 22.4 5.55 21.75 5.25 21 5 Z M 21 18.5 C 19.9 18.15 18.7 18 17.5 18 C 15.8 18 13.35 18.65 12 19.5 V 8 C 13.45 6.9 15.55 6.5 17.5 6.5 C 18.7 6.5 19.9 6.65 21 7 V 18.5 Z',
  },
  {
    id: 'edu_certificate_diploma',
    name: 'Certificate & Diploma',
    category: 'education',
    tags: ['certificate', 'diploma', 'degree', 'award', 'seal', 'qualification'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 9,
    defaultHeightMm: 9,
    svgPath:
      'M 19 3 H 5 C 3.9 3 3 3.9 3 5 V 19 C 3 20.1 3.9 21 5 21 H 19 C 20.1 21 21 20.1 21 19 V 5 C 21 3.9 20.1 3 19 3 Z M 19 19 H 5 V 5 H 19 V 19 Z M 12 6 C 9.79 6 8 7.79 8 10 C 8 12.21 9.79 14 12 14 C 14.21 14 16 12.21 16 10 C 16 7.79 14.21 6 12 6 Z M 13.5 15.26 L 15 18 L 12 17 L 9 18 L 10.5 15.26 C 10.98 15.42 11.48 15.5 12 15.5 C 12.52 15.5 13.02 15.42 13.5 15.26 Z',
  },
  {
    id: 'edu_school_building',
    name: 'School / Academy Building',
    category: 'education',
    tags: ['school', 'academy', 'university', 'college', 'building', 'campus'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 10,
    defaultHeightMm: 9,
    svgPath:
      'M 12 3 L 1 9 L 4 10.6 V 20 H 20 V 10.6 L 23 9 L 12 3 Z M 10 18 H 7 V 14 H 10 V 18 Z M 17 18 H 14 V 14 H 17 V 18 Z M 12 8 C 10.9 8 10 7.1 10 6 C 10 4.9 10.9 4 12 4 C 13.1 4 14 4.9 14 6 C 14 7.1 13.1 8 12 8 Z',
  },
  {
    id: 'edu_science_flask',
    name: 'Science Chemistry Flask',
    category: 'education',
    tags: ['science', 'chemistry', 'flask', 'lab', 'biology', 'experiment'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 7,
    defaultHeightMm: 9,
    svgPath:
      'M 6 22 H 18 C 19.1 22 19.8 20.8 19.2 19.9 L 14 11.5 V 5 H 15 V 3 H 9 V 5 H 10 V 11.5 L 4.8 19.9 C 4.2 20.8 4.9 22 6 22 Z M 7.5 18 L 10.5 13.2 L 13.5 18 Z',
  },
  {
    id: 'edu_trophy_cup',
    name: 'Honor Trophy Cup',
    category: 'education',
    tags: ['trophy', 'cup', 'winner', 'award', 'honor', 'sports', 'achievement'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 9,
    svgPath:
      'M 19 3 H 17 V 1 H 7 V 3 H 5 C 3.9 3 3 3.9 3 5 V 8 C 3 10.55 4.92 12.63 7.39 12.93 C 8.14 14.36 9.5 15.39 11 15.82 V 19 H 8 V 21 H 16 V 19 H 13 V 15.82 C 14.5 15.39 15.86 14.36 16.61 12.93 C 19.08 12.63 21 10.55 21 8 V 5 C 21 3.9 20.1 3 19 3 Z M 5 8 V 5 H 7 V 10.5 C 5.8 9.9 5 8.9 5 8 Z M 19 8 C 19 8.9 18.2 9.9 17 10.5 V 5 H 19 V 8 Z',
  },

  // ==========================================
  // 4. IDENTITY & PROFILE BADGES
  // ==========================================
  {
    id: 'id_user_silhouette',
    name: 'Student / User Profile',
    category: 'identity',
    tags: ['user', 'student', 'profile', 'avatar', 'person', 'member', 'identity'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 8,
    svgPath:
      'M 12 12 C 14.21 12 16 10.21 16 8 C 16 5.79 14.21 4 12 4 C 9.79 4 8 5.79 8 8 C 8 10.21 9.79 12 12 12 Z M 12 14 C 9.33 14 4 15.34 4 18 V 20 H 20 V 18 C 20 15.34 14.67 14 12 14 Z',
  },
  {
    id: 'id_badge_card',
    name: 'Lanyard Badge ID Card',
    category: 'identity',
    tags: ['badge', 'card', 'lanyard', 'credential', 'pass', 'access'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 10,
    svgPath:
      'M 17 2 H 7 C 5.9 2 5 2.9 5 4 V 20 C 5 21.1 5.9 22 7 22 H 17 C 18.1 22 19 21.1 19 20 V 4 C 19 2.9 18.1 2 17 2 Z M 14 4 V 5 H 10 V 4 H 14 Z M 12 8 C 13.1 8 14 8.9 14 10 C 14 11.1 13.1 12 12 12 C 10.9 12 10 11.1 10 10 C 10 8.9 10.9 8 12 8 Z M 16 16 H 8 V 14.5 C 8 13.5 10 13 12 13 C 14 13 16 13.5 16 14.5 V 16 Z M 16 19 H 8 V 17.5 H 16 V 19 Z',
  },
  {
    id: 'id_fingerprint',
    name: 'Biometric Fingerprint',
    category: 'identity',
    tags: ['fingerprint', 'biometric', 'security', 'identity', 'scan', 'auth'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 9,
    svgPath:
      'M 17.81 4.47 C 17.73 4.47 17.65 4.45 17.58 4.41 C 15.66 3.42 14.00 3 12.01 3 C 10.03 3 8.36 3.42 6.44 4.41 C 6.13 4.57 5.74 4.44 5.58 4.13 C 5.43 3.82 5.55 3.43 5.87 3.28 C 8.01 2.18 9.90 1.7 12.01 1.7 C 14.12 1.7 16.02 2.18 18.16 3.28 C 18.47 3.44 18.60 3.82 18.44 4.13 C 18.31 4.35 18.06 4.47 17.81 4.47 Z M 12 7 C 9.79 7 8 8.79 8 11 V 17 C 8 18.1 8.9 19 10 19 C 11.1 19 12 18.1 12 17 V 11 C 12 11 12 10.5 12.5 10.5 C 13 10.5 13 11 13 11 V 17 C 13 19.21 14.79 21 17 21 C 19.21 21 21 19.21 21 17 V 11 C 21 8.79 19.21 7 17 7 C 15.5 7 14 7.6 13 8.6 C 12 7.6 10.5 7 9 7 Z',
  },
  {
    id: 'id_verified_badge',
    name: 'Verified Star Badge',
    category: 'identity',
    tags: ['verified', 'badge', 'checkmark', 'official', 'seal', 'certified'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 8,
    svgPath:
      'M 23 12 L 20.56 9.22 L 20.9 5.54 L 17.29 4.72 L 15.4 1.54 L 12 3 L 8.6 1.54 L 6.71 4.72 L 3.1 5.53 L 3.44 9.21 L 1 12 L 3.44 14.78 L 3.1 18.47 L 6.71 19.29 L 8.6 22.47 L 12 21 L 15.4 22.46 L 17.29 19.28 L 20.9 18.46 L 20.56 14.78 L 23 12 Z M 10.09 16.72 L 6.29 12.91 L 7.7 11.5 L 10.09 13.89 L 16.29 7.69 L 17.7 9.1 L 10.09 16.72 Z',
  },

  // ==========================================
  // 5. SECURITY & ACCESS
  // ==========================================
  {
    id: 'sec_shield_check',
    name: 'Security Shield',
    category: 'security',
    tags: ['shield', 'security', 'protection', 'safe', 'guard', 'secure'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 10,
    svgPath:
      'M 12 1 L 3 5 V 11 C 3 16.55 6.84 21.74 12 23 C 17.16 21.74 21 16.55 21 11 V 5 L 12 1 Z M 10 16.5 L 6 12.5 L 7.41 11.09 L 10 13.67 L 16.59 7.09 L 18 8.5 L 10 16.5 Z',
  },
  {
    id: 'sec_smart_chip',
    name: 'Smartcard Microchip',
    category: 'security',
    tags: ['chip', 'smartcard', 'emv', 'electronic', 'nfc', 'contact'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 9,
    defaultHeightMm: 8,
    svgPath:
      'M 4 4 H 20 C 21.1 4 22 4.9 22 6 V 18 C 22 19.1 21.1 20 20 20 H 4 C 2.9 20 2 19.1 2 18 V 6 C 2 4.9 2.9 4 4 4 Z M 7 6 H 5 V 9 H 7 V 6 Z M 11 6 H 9 V 9 H 11 V 6 Z M 15 6 H 13 V 9 H 15 V 6 Z M 19 6 H 17 V 9 H 19 V 6 Z M 19 15 H 17 V 18 H 19 V 15 Z M 15 15 H 13 V 18 H 15 V 15 Z M 11 15 H 9 V 18 H 11 V 15 Z M 7 15 H 5 V 18 H 7 V 15 Z M 19 11 H 5 V 13 H 19 V 11 Z',
  },
  {
    id: 'sec_nfc_contactless',
    name: 'NFC Contactless Waves',
    category: 'security',
    tags: ['nfc', 'rfid', 'contactless', 'wave', 'signal', 'wireless', 'tap'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 7,
    defaultHeightMm: 8,
    svgPath:
      'M 12 2 C 6.48 2 2 6.48 2 12 C 2 17.52 6.48 22 12 22 C 17.52 22 22 17.52 22 12 C 22 6.48 17.52 2 12 2 Z M 7.07 14.93 C 6.43 14.16 6 13.13 6 12 C 6 10.87 6.43 9.84 7.07 9.07 L 8.49 10.49 C 8.18 10.92 8 11.44 8 12 C 8 12.56 8.18 13.08 8.49 13.51 L 7.07 14.93 Z M 10.61 17.02 C 9.32 15.77 8.5 14 8.5 12 C 8.5 10 9.32 8.23 10.61 6.98 L 12.02 8.39 C 11.08 9.3 10.5 10.58 10.5 12 C 10.5 13.42 11.08 14.7 12.02 15.61 L 10.61 17.02 Z M 14.14 19.12 C 12.21 17.38 11 14.83 11 12 C 11 9.17 12.21 6.62 14.14 4.88 L 15.56 6.3 C 13.97 7.74 13 9.75 13 12 C 13 14.25 13.97 16.26 15.56 17.7 L 14.14 19.12 Z',
  },
  {
    id: 'sec_key_pass',
    name: 'Access Key',
    category: 'security',
    tags: ['key', 'access', 'pass', 'door', 'lock', 'entry'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 8,
    svgPath:
      'M 12.65 10 C 11.83 7.67 9.61 6 7 6 C 3.69 6 1 8.69 1 12 C 1 15.31 3.69 18 7 18 C 9.61 18 11.83 16.33 12.65 14 H 17 V 18 H 21 V 14 H 23 V 10 H 12.65 Z M 7 14 C 5.9 14 5 13.1 5 12 C 5 10.9 5.9 10 7 10 C 8.1 10 9 10.9 9 12 C 9 13.1 8.1 14 7 14 Z',
  },

  // ==========================================
  // 6. MEDICAL & HEALTHCARE
  // ==========================================
  {
    id: 'med_first_aid_cross',
    name: 'Medical Red Cross',
    category: 'medical',
    tags: ['medical', 'cross', 'firstaid', 'hospital', 'clinic', 'health', 'doctor'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 8,
    svgPath:
      'M 19 10.5 H 13.5 V 5 H 10.5 V 10.5 H 5 V 13.5 H 10.5 V 19 H 13.5 V 13.5 H 19 V 10.5 Z',
  },
  {
    id: 'med_heart_pulse',
    name: 'Heart Pulse ECG',
    category: 'medical',
    tags: ['heart', 'pulse', 'ecg', 'cardio', 'health', 'life', 'vital'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 9,
    defaultHeightMm: 8,
    svgPath:
      'M 12 21.35 L 10.55 20.03 C 5.4 15.36 2 12.28 2 8.5 C 2 5.42 4.42 3 7.5 3 C 9.24 3 10.91 3.81 12 5.09 C 13.09 3.81 14.76 3 16.5 3 C 19.58 3 22 5.42 22 8.5 C 22 12.28 18.6 15.36 13.45 20.04 L 12 21.35 Z',
  },
  {
    id: 'med_blood_drop',
    name: 'Blood Group Drop',
    category: 'medical',
    tags: ['blood', 'drop', 'type', 'group', 'donor', 'hospital'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 7,
    defaultHeightMm: 9,
    svgPath:
      'M 12 2.69 L 5.66 9.04 C 2.15 12.55 2.15 18.24 5.66 21.75 C 9.17 25.26 14.86 25.26 18.37 21.75 C 21.88 18.24 21.88 12.55 18.37 9.04 L 12 2.69 Z M 12 18 C 10.34 18 9 16.66 9 15 C 9 14.45 9.45 14 10 14 C 10.55 14 11 14.45 11 15 C 11 15.55 11.45 16 12 16 C 12.55 16 13 15.55 13 15 C 13 14.45 13.45 14 14 14 C 14.55 14 15 14.45 15 15 C 15 16.66 13.66 18 12 18 Z',
  },
  {
    id: 'med_caduceus_staff',
    name: 'Caduceus Medical Staff',
    category: 'medical',
    tags: ['caduceus', 'staff', 'snakes', 'asclepius', 'pharmacy', 'medicine'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 10,
    svgPath:
      'M 12 2 C 10.9 2 10 2.9 10 4 C 10 4.6 10.3 5.1 10.7 5.5 C 7.8 6.4 5.7 8.9 5.2 12 H 7.3 C 7.7 10 9.2 8.4 11 8 V 10.2 C 9.8 10.6 9 11.7 9 13 C 9 14.4 10.1 15.6 11.5 15.9 V 22 H 12.5 V 15.9 C 13.9 15.6 15 14.4 15 13 C 15 11.7 14.2 10.6 13 10.2 V 8 C 14.8 8.4 16.3 10 16.7 12 H 18.8 C 18.3 8.9 16.2 6.4 13.3 5.5 C 13.7 5.1 14 4.6 14 4 C 14 2.9 13.1 2 12 2 Z',
  },

  // ==========================================
  // 7. SHAPES, STARS & SEALS
  // ==========================================
  {
    id: 'shp_star_five',
    name: 'Classic 5-Point Star',
    category: 'shapes',
    tags: ['star', 'favorite', 'rating', 'badge', 'five'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 8,
    svgPath:
      'M 12 17.27 L 18.18 21 L 16.54 13.97 L 22 9.24 L 14.81 8.63 L 12 2 L 9.19 8.63 L 2 9.24 L 7.46 13.97 L 5.82 21 Z',
  },
  {
    id: 'shp_star_four',
    name: 'Sparkle 4-Point Diamond Star',
    category: 'shapes',
    tags: ['sparkle', 'star', 'diamond', 'four', 'accent', 'shine'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 8,
    svgPath:
      'M 12 2 L 14.5 9.5 L 22 12 L 14.5 14.5 L 12 22 L 9.5 14.5 L 2 12 L 9.5 9.5 Z',
  },
  {
    id: 'shp_star_eight',
    name: '8-Point Compass Star',
    category: 'shapes',
    tags: ['star', 'compass', 'eight', 'seal', 'order', 'crest'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 9,
    defaultHeightMm: 9,
    svgPath:
      'M 12 2 L 14.1 8 L 19.5 4.5 L 16 9.9 L 22 12 L 16 14.1 L 19.5 19.5 L 14.1 16 L 12 22 L 9.9 16 L 4.5 19.5 L 8 14.1 L 2 12 L 8 9.9 L 4.5 4.5 L 9.9 8 Z',
  },
  {
    id: 'shp_rosette_seal',
    name: 'Official Rosette Seal',
    category: 'shapes',
    tags: ['rosette', 'seal', 'badge', 'award', 'stamp', 'official'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 10,
    defaultHeightMm: 10,
    svgPath:
      'M 12 2 L 14.1 3.9 L 16.9 3.5 L 18 6.1 L 20.6 7.3 L 20.5 10.1 L 22.4 12 L 20.5 13.9 L 20.6 16.7 L 18 17.9 L 16.9 20.5 L 14.1 20.1 L 12 22 L 9.9 20.1 L 7.1 20.5 L 6 17.9 L 3.4 16.7 L 3.5 13.9 L 1.6 12 L 3.5 10.1 L 3.4 7.3 L 6 6.1 L 7.1 3.5 L 9.9 3.9 Z M 12 6 C 8.69 6 6 8.69 6 12 C 6 15.31 8.69 18 12 18 C 15.31 18 18 15.31 18 12 C 18 8.69 15.31 6 12 6 Z',
  },

  // ==========================================
  // 8. TRANSPORTATION & CAMPUS
  // ==========================================
  {
    id: 'trn_school_bus',
    name: 'School Bus Transit',
    category: 'transport',
    tags: ['bus', 'schoolbus', 'transport', 'commute', 'transit', 'vehicle'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 10,
    defaultHeightMm: 8,
    svgPath:
      'M 4 16 C 4 16.88 4.39 17.67 5 18.22 V 20 C 5 20.55 5.45 21 6 21 H 7 C 7.55 21 8 20.55 8 20 V 19 H 16 V 20 C 16 20.55 16.45 21 17 21 H 18 C 18.55 21 19 20.55 19 20 V 18.22 C 19.61 17.67 20 16.88 20 16 V 6 C 20 2.5 16.42 2 12 2 C 7.58 2 4 2.5 4 6 V 16 Z M 7.5 17 C 6.67 17 6 16.33 6 15.5 C 6 14.67 6.67 14 7.5 14 C 8.33 14 9 14.67 9 15.5 C 9 16.33 8.33 17 7.5 17 Z M 16.5 17 C 15.67 17 15 16.33 15 15.5 C 15 14.67 15.67 14 16.5 14 C 17.33 14 18 14.67 18 15.5 C 18 16.33 17.33 17 16.5 17 Z M 18 11 H 6 V 6 H 18 V 11 Z',
  },
  {
    id: 'trn_car_sedan',
    name: 'Automobile / Car',
    category: 'transport',
    tags: ['car', 'parking', 'auto', 'vehicle', 'staff'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 10,
    defaultHeightMm: 7,
    svgPath:
      'M 18.92 6.01 C 18.72 5.42 18.16 5 17.5 5 H 6.5 C 5.84 5 5.28 5.42 5.08 6.01 L 3 12 V 20 C 3 20.55 3.45 21 4 21 H 5 C 5.55 21 6 20.55 6 20 V 19 H 18 V 20 C 18 20.55 18.45 21 19 21 H 20 C 20.55 21 21 20.55 21 20 V 12 L 18.92 6.01 Z M 6.5 16 C 5.67 16 5 15.33 5 14.5 C 5 13.67 5.67 13 6.5 13 C 7.33 13 8 13.67 8 14.5 C 8 15.33 7.33 16 6.5 16 Z M 17.5 16 C 16.67 16 16 15.33 16 14.5 C 16 13.67 16.67 13 17.5 13 C 18.33 13 19 13.67 19 14.5 C 19 15.33 18.33 16 17.5 16 Z M 5 11 L 6.5 6.5 H 17.5 L 19 11 H 5 Z',
  },

  // ==========================================
  // 9. OFFICE & ADMINISTRATION
  // ==========================================
  {
    id: 'off_briefcase',
    name: 'Employee Briefcase',
    category: 'office',
    tags: ['briefcase', 'work', 'job', 'employee', 'staff', 'office', 'career'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 9,
    defaultHeightMm: 8,
    svgPath:
      'M 20 6 H 16 V 4 C 16 2.9 15.1 2 14 2 H 10 C 8.9 2 8 2.9 8 4 V 6 H 4 C 2.9 6 2 6.9 2 8 V 19 C 2 20.1 2.9 21 4 21 H 20 C 21.1 21 22 20.1 22 19 V 8 C 22 6.9 21.1 6 20 6 Z M 10 4 H 14 V 6 H 10 V 4 Z M 20 19 H 4 V 14 H 20 V 19 Z M 20 12 H 15 V 13 H 9 V 12 H 4 V 8 H 20 V 12 Z',
  },
  {
    id: 'off_scales_justice',
    name: 'Scales of Justice / Law',
    category: 'office',
    tags: ['scales', 'justice', 'law', 'legal', 'court', 'ethics', 'balance'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 9,
    defaultHeightMm: 9,
    svgPath:
      'M 12 2 C 11.45 2 11 2.45 11 3 V 4.09 C 7.05 4.54 4 7.91 4 12 C 4 12.55 4.45 13 5 13 H 7 L 3 20 H 11 L 7 13 H 9.09 C 9.54 16.95 12.91 20 17 20 C 17.55 20 18 19.55 18 19 V 18 C 18 17.45 17.55 17 17 17 C 14.24 17 12 14.76 12 12 V 3 C 12 2.45 11.55 2 12 2 Z M 13 4.09 V 7.09 C 14.78 7.57 16.2 8.94 16.74 10.71 L 18.5 7.19 C 17.13 5.42 15.2 4.36 13 4.09 Z',
  },
  {
    id: 'off_calendar_date',
    name: 'Validity Calendar Date',
    category: 'office',
    tags: ['calendar', 'date', 'validity', 'expiry', 'schedule', 'year', 'term', 'assment'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 8,
    svgPath:
      'M 19 3 H 18 V 1 H 16 V 3 H 8 V 1 H 6 V 3 H 5 C 3.89 3 3.01 3.9 3.01 5 L 3 19 C 3 20.1 3.89 21 5 21 H 19 C 20.1 21 21 20.1 21 19 V 5 C 21 3.9 20.1 3 19 3 Z M 19 19 H 5 V 8 H 19 V 19 Z M 7 10 H 12 V 15 H 7 Z',
  },

  // Additional High-Demand ID Card Symbols
  {
    id: 'div_motto_double_dot',
    name: 'School Motto Double-Pointed Spear Rule',
    category: 'dividers',
    tags: ['divider', 'spear', 'motto', 'pointed', 'dots', 'school', 'banner'],
    viewBoxWidth: 100,
    viewBoxHeight: 20,
    defaultWidthMm: 60,
    defaultHeightMm: 3,
    svgPath:
      'M 0 10 L 8 7 L 44 9 L 44 11 L 8 13 Z M 48 10 C 48 8.9 48.9 8 50 8 C 51.1 8 52 8.9 52 10 C 52 11.1 51.1 12 50 12 C 48.9 12 48 11.1 48 10 Z M 56 9 L 92 7 L 100 10 L 92 13 L 56 11 Z',
  },
  {
    id: 'shp_banner_ribbon_arrow',
    name: 'Arrow-Tipped Capsule Banner',
    category: 'shapes',
    tags: ['banner', 'capsule', 'arrow', 'ribbon', 'motto', 'badge', 'text'],
    viewBoxWidth: 100,
    viewBoxHeight: 20,
    defaultWidthMm: 50,
    defaultHeightMm: 8,
    svgPath:
      'M 10 3 L 90 3 L 98 10 L 90 17 L 10 17 L 2 10 Z',
  },
  {
    id: 'id_users_family',
    name: 'Parents / Guardian Family Profile',
    category: 'identity',
    tags: ['parent', 'guardian', 'family', 'users', 'people', 'contact', 'mother', 'father'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 8,
    svgPath:
      'M 16 11 C 17.66 11 18.99 9.66 18.99 8 C 18.99 6.34 17.66 5 16 5 C 14.34 5 13 6.34 13 8 C 13 9.66 14.34 11 16 11 Z M 8 11 C 9.66 11 10.99 9.66 10.99 8 C 10.99 6.34 9.66 5 8 5 C 6.34 5 5 6.34 5 8 C 5 9.66 6.34 11 8 11 Z M 8 13 C 5.67 13 1 14.17 1 16.5 V 19 H 15 V 16.5 C 15 14.17 10.33 13 8 13 Z M 16 13 C 15.71 13 15.38 13.02 15.03 13.05 C 16.19 13.89 17 15.02 17 16.5 V 19 H 23 V 16.5 C 23 14.17 18.33 13 16 13 Z',
  },
  {
    id: 'cnt_phone_circle',
    name: 'Phone Badge (Circle Filled)',
    category: 'contact',
    tags: ['phone', 'circle', 'badge', 'contact', 'call', 'parent', 'hotline'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 8,
    svgPath:
      'M 12 2 C 6.48 2 2 6.48 2 12 C 2 17.52 6.48 22 12 22 C 17.52 22 22 17.52 22 12 C 22 6.48 17.52 2 12 2 Z M 8.5 7.5 H 10.5 L 11.2 9.3 L 10.3 10.2 C 11.1 11.8 12.2 12.9 13.8 13.7 L 14.7 12.8 L 16.5 13.5 V 15.5 C 16.5 16 16 16.5 15.5 16.5 C 11.5 16.5 7.5 12.5 7.5 8.5 C 7.5 8 8 7.5 8.5 7.5 Z',
  },
  {
    id: 'cnt_pin_circle',
    name: 'Location Pin Badge (Circle Filled)',
    category: 'contact',
    tags: ['location', 'pin', 'map', 'circle', 'badge', 'address', 'pobox'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 8,
    svgPath:
      'M 12 2 C 6.48 2 2 6.48 2 12 C 2 17.52 6.48 22 12 22 C 17.52 22 22 17.52 22 12 C 22 6.48 17.52 2 12 2 Z M 12 6 C 14.2 6 16 7.8 16 10 C 16 13 12 17 12 17 C 12 17 8 13 8 10 C 8 7.8 9.8 6 12 6 Z M 12 8.5 C 11.17 8.5 10.5 9.17 10.5 10 C 10.5 10.83 11.17 11.5 12 11.5 C 12.83 11.5 13.5 10.83 13.5 10 C 13.5 9.17 12.83 8.5 12 8.5 Z',
  },
  {
    id: 'sec_lock_closed',
    name: 'Security Padlock',
    category: 'security',
    tags: ['lock', 'security', 'padlock', 'private', 'secure', 'confidential'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 8,
    svgPath:
      'M 18 8 H 17 V 6 C 17 3.24 14.76 1 12 1 C 9.24 1 7 3.24 7 6 V 8 H 6 C 4.9 8 4 8.9 4 10 V 20 C 4 21.1 4.9 22 6 22 H 18 C 19.1 22 20 21.1 20 20 V 10 C 20 8.9 19.1 8 18 8 Z M 9 6 C 9 4.34 10.34 3 12 3 C 13.66 3 15 4.34 15 6 V 8 H 9 V 6 Z M 12 17 C 10.9 17 10 16.1 10 15 C 10 13.9 10.9 13 12 13 C 13.1 13 14 13.9 14 15 C 14 16.1 13.1 17 12 17 Z',
  },
  {
    id: 'edu_pencil_ruler',
    name: 'Pencil & Drafting Edit',
    category: 'education',
    tags: ['pencil', 'edit', 'draft', 'write', 'author', 'signature', 'stationery'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 8,
    svgPath:
      'M 3 17.25 V 21 H 6.75 L 17.81 9.94 L 14.06 6.19 L 3 17.25 Z M 20.71 7.04 C 21.1 6.65 21.1 6.02 20.71 5.63 L 18.37 3.29 C 17.98 2.9 17.35 2.9 16.96 3.29 L 15.13 5.12 L 18.88 8.87 L 20.71 7.04 Z',
  },
  {
    id: 'edu_school_bell',
    name: 'School Session Bell',
    category: 'education',
    tags: ['bell', 'alarm', 'notice', 'session', 'term', 'period', 'school'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 8,
    svgPath:
      'M 12 22 C 13.1 22 14 21.1 14 20 H 10 C 10 21.1 10.9 22 12 22 Z M 18 16 V 11 C 18 7.93 16.37 5.36 13.5 4.68 V 4 C 13.5 3.17 12.83 2.5 12 2.5 C 11.17 2.5 10.5 3.17 10.5 4 V 4.68 C 7.64 5.36 6 7.92 6 11 V 16 L 4 18 V 19 H 20 V 18 L 18 16 Z',
  },
  {
    id: 'edu_calculator',
    name: 'Math Calculator',
    category: 'education',
    tags: ['calculator', 'math', 'finance', 'accounting', 'exam', 'assessment'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 9,
    svgPath:
      'M 19 3 H 5 C 3.9 3 3 3.9 3 5 V 19 C 3 20.1 3.9 21 5 21 H 19 C 20.1 21 21 20.1 21 19 V 5 C 21 3.9 20.1 3 19 3 Z M 19 19 H 5 V 5 H 19 V 19 Z M 7 7 H 17 V 9 H 7 V 7 Z M 7 11 H 9 V 13 H 7 V 11 Z M 11 11 H 13 V 13 H 11 V 11 Z M 15 11 H 17 V 13 H 15 V 11 Z M 7 15 H 9 V 17 H 7 V 15 Z M 11 15 H 13 V 17 H 11 V 15 Z M 15 15 H 17 V 17 H 15 V 15 Z',
  },
  {
    id: 'shp_shield_blank',
    name: 'Heraldic Crest Shield Blank',
    category: 'shapes',
    tags: ['shield', 'crest', 'coat of arms', 'insignia', 'frame', 'emblem'],
    viewBoxWidth: 24,
    viewBoxHeight: 24,
    defaultWidthMm: 8,
    defaultHeightMm: 10,
    svgPath:
      'M 12 2 L 4 5 V 11 C 4 16.55 7.42 21.74 12 23 C 16.58 21.74 20 16.55 20 11 V 5 L 12 2 Z',
  },
];

const CUSTOM_SYMBOLS_STORAGE_KEY = 'whiz_custom_id_symbols';
let cachedDiskSymbols: IdSymbol[] | null = null;

export async function hydrateCustomSymbolsFromDisk(): Promise<IdSymbol[]> {
  if (typeof window !== 'undefined' && window.electronAPI?.storageReadJson) {
    try {
      const raw = await window.electronAPI.storageReadJson(CUSTOM_SYMBOLS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as IdSymbol[];
        if (Array.isArray(parsed)) {
          cachedDiskSymbols = parsed;
          try {
            localStorage.setItem(CUSTOM_SYMBOLS_STORAGE_KEY, raw);
          } catch {
            // ignore
          }
          return parsed;
        }
      } else {
        // Migrate existing localStorage custom symbols to C:\ProgramData\whizid
        const legacy = localStorage.getItem(CUSTOM_SYMBOLS_STORAGE_KEY);
        if (legacy) {
          await window.electronAPI.storageWriteJson?.(CUSTOM_SYMBOLS_STORAGE_KEY, legacy);
          const parsed = JSON.parse(legacy) as IdSymbol[];
          cachedDiskSymbols = Array.isArray(parsed) ? parsed : [];
          return cachedDiskSymbols;
        }
      }
    } catch {
      // ignore
    }
  }
  return getCustomSymbols();
}

export function getCustomSymbols(): IdSymbol[] {
  if (cachedDiskSymbols) return cachedDiskSymbols;
  try {
    const raw = localStorage.getItem(CUSTOM_SYMBOLS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('Failed to load custom symbols from storage:', e);
    return [];
  }
}

export function saveCustomSymbol(symbol: IdSymbol): void {
  try {
    const existing = getCustomSymbols();
    const updated = [symbol, ...existing.filter((s) => s.id !== symbol.id)];
    cachedDiskSymbols = updated;
    const json = JSON.stringify(updated);
    localStorage.setItem(CUSTOM_SYMBOLS_STORAGE_KEY, json);
    if (typeof window !== 'undefined' && window.electronAPI?.storageWriteJson) {
      void window.electronAPI.storageWriteJson(CUSTOM_SYMBOLS_STORAGE_KEY, json);
    }
  } catch (e) {
    console.error('Failed to save custom symbol to storage:', e);
  }
}

export function deleteCustomSymbol(id: string): void {
  try {
    const existing = getCustomSymbols();
    const updated = existing.filter((s) => s.id !== id);
    cachedDiskSymbols = updated;
    const json = JSON.stringify(updated);
    localStorage.setItem(CUSTOM_SYMBOLS_STORAGE_KEY, json);
    if (typeof window !== 'undefined' && window.electronAPI?.storageWriteJson) {
      void window.electronAPI.storageWriteJson(CUSTOM_SYMBOLS_STORAGE_KEY, json);
    }
  } catch (e) {
    console.error('Failed to delete custom symbol:', e);
  }
}

export function getAllSymbols(_version?: number): IdSymbol[] {
  const custom = getCustomSymbols();
  return [...custom, ...ID_SYMBOLS];
}

