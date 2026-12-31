import type { Bible } from './bible'
import type { Song } from './types'

// A SMALL sample of the King James Version (public domain) so you can try scripture search.
// To use a full Bible, produce a JSON file in this same shape (see README) and load it instead.
export const KJV_SAMPLE: Bible = {
  id: 'kjv-sample',
  name: 'KJV (sample)',
  data: {
    Genesis: { 1: { 1: 'In the beginning God created the heaven and the earth.' } },
    Joshua: {
      1: {
        9: 'Have not I commanded thee? Be strong and of a good courage; be not afraid, neither be thou dismayed: for the LORD thy God is with thee whithersoever thou goest.'
      }
    },
    Psalms: {
      23: {
        1: 'The LORD is my shepherd; I shall not want.',
        2: 'He maketh me to lie down in green pastures: he leadeth me beside the still waters.',
        3: "He restoreth my soul: he leadeth me in the paths of righteousness for his name's sake.",
        4: 'Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me; thy rod and thy staff they comfort me.',
        5: 'Thou preparest a table before me in the presence of mine enemies: thou anointest my head with oil; my cup runneth over.',
        6: 'Surely goodness and mercy shall follow me all the days of my life: and I will dwell in the house of the LORD for ever.'
      },
      46: { 1: 'God is our refuge and strength, a very present help in trouble.' }
    },
    Proverbs: {
      3: {
        5: 'Trust in the LORD with all thine heart; and lean not unto thine own understanding.',
        6: 'In all thy ways acknowledge him, and he shall direct thy paths.'
      }
    },
    Isaiah: {
      40: {
        31: 'But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.'
      }
    },
    Jeremiah: {
      29: {
        11: 'For I know the thoughts that I think toward you, saith the LORD, thoughts of peace, and not of evil, to give you an expected end.'
      }
    },
    Matthew: {
      6: {
        33: 'But seek ye first the kingdom of God, and his righteousness; and all these things shall be added unto you.'
      },
      11: {
        28: 'Come unto me, all ye that labour and are heavy laden, and I will give you rest.'
      }
    },
    John: {
      1: {
        1: 'In the beginning was the Word, and the Word was with God, and the Word was God.',
        2: 'The same was in the beginning with God.',
        3: 'All things were made by him; and without him was not any thing made that was made.',
        4: 'In him was life; and the life was the light of men.',
        5: 'And the light shineth in darkness; and the darkness comprehended it not.'
      },
      3: {
        16: 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.',
        17: 'For God sent not his Son into the world to condemn the world; but that the world through him might be saved.'
      }
    },
    Romans: {
      8: {
        28: 'And we know that all things work together for good to them that love God, to them who are the called according to his purpose.'
      }
    },
    Ephesians: {
      2: {
        8: 'For by grace are ye saved through faith; and that not of yourselves: it is the gift of God:',
        9: 'Not of works, lest any man should boast.'
      }
    },
    Philippians: { 4: { 13: 'I can do all things through Christ which strengtheneth me.' } },
    '1 John': { 4: { 8: 'He that loveth not knoweth not God; for God is love.' } }
  }
}

// Original sample song written for this project (so there are no licensing questions).
export const SAMPLE_SONG: Song = {
  id: 'sample-morning-light',
  title: 'Morning Light (sample)',
  author: 'Magnify sample',
  order: 'Verse 1, Chorus, Verse 2, Chorus',
  text: `[Verse 1]
The dark gives way to morning light
Every shadow slips away
New mercies rise with every sun
We lift our voice today

[Verse 2]
Your faithful hand has held us fast
Through the storm and through the night
Now we stand and sing again
You are our hope and light

[Chorus]
Shine on us, shine on us
Fill this place with your song
Shine on us, shine on us
To you our hearts belong`
}
