/**
 * SwarSync Sample Phrases for Demo
 * 8 one-tap phrases covering different scenarios
 */

export const SAMPLE_PHRASES = [
  {
    id: 'sp1',
    label: '🤰 Normal Visit',
    labelHi: 'Saadhaaran Visit',
    text: 'Priya Devi, saat mahine pregnant hain, BP ek sau bees by assi, iron aur folic acid di, agle hafte milenge',
    description: 'Simple visit with normal BP',
  },
  {
    id: 'sp2',
    label: '⚠️ High BP',
    labelHi: 'Zyada BP',
    text: 'Sunita Kumari aath mahine pregnant, BP ek sau pachaas by nabbe, pair mein sujan hai, methyldopa di, teen din baad aaye',
    description: 'High BP with swelling - HIGH risk',
  },
  {
    id: 'sp3',
    label: '🚨 Severe BP',
    labelHi: 'Bahut Zyada BP',
    text: 'Meena Bai chhah mahine, BP ek sau saath by ek sau das, sir dard aur aankhen dhundhli, turant PHC bhejo',
    description: 'Severe BP - triggers red alert',
  },
  {
    id: 'sp4',
    label: '💊 Medicines Given',
    labelHi: 'Dawaiyan Di',
    text: 'Radha Bai paanch mahine pregnant, BP ek sau tees by assi, iron folic calcium aur vitamin d di, do hafte baad aaye',
    description: 'Multiple medicines given',
  },
  {
    id: 'sp5',
    label: '🩸 Danger Signs',
    labelHi: 'Khatarnak Signs',
    text: 'Geeta Devi saath mahine, BP ek sau bees by sattar, khoon aa raha hai aur bachha nahi hil raha, aaj PHC bhejo',
    description: 'Bleeding and reduced fetal movement',
  },
  {
    id: 'sp6',
    label: '📋 Simple Record',
    labelHi: 'Simple Record',
    text: 'Kavita teen mahine pregnant hai, BP normal hai, folic acid di, agle hafte check karenge',
    description: 'Simple first trimester visit',
  },
  {
    id: 'sp7',
    label: '📅 Follow-up Today',
    labelHi: 'Aaj Follow-up',
    text: 'Anita Devi aath mahine, BP ek sau bees by assi, calcium di, parson phir aana',
    description: 'Visit with next follow-up in 2 days',
  },
  {
    id: 'sp8',
    label: '🔢 Numeric BP',
    labelHi: 'Number BP',
    text: 'Pooja Sharma 150 by 90 BP hai, 7 month pregnant, iron tablet di',
    description: 'Using numeric BP format',
  },
];

export const FOLLOW_UP_PHRASES = {
  confirmYes: ['haan', 'han', 'yes', 'theek hai', 'sahi hai', 'correct', 'bilkul', 'achha'],
  confirmNo: ['nahi', 'nahin', 'no', 'galat', 'nahi sahi', 'nahi tha'],
  cancel: ['rehne do', 'chhod do', 'cancel', 'band karo', 'mat karo', 'nahi chahiye'],
};
