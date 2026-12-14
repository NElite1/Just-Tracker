import { Dumbbell, GraduationCap, HeartHandshake, Salad, Wallet } from 'lucide-react'

/**
 * The trackers to come. Until each one is built, its page offers a few goals to
 * start from: they open in Plan, ready to change and add.
 */
export const TRACKERS = [
  {
    id: 'finance',
    name: 'Finance',
    Icon: Wallet,
    ideas: [
      { aim: 'Write down what I spent', period: 'day', number: 1 },
      { aim: 'Spend nothing extra', period: 'week', number: 2, unit: 'days' },
      { aim: 'Put money aside', period: 'month', number: 1 },
    ],
  },
  {
    id: 'nutrition',
    name: 'Nutrition',
    Icon: Salad,
    ideas: [
      { aim: 'Drink water', period: 'day', number: 8, unit: 'glasses' },
      { aim: 'Eat vegetables or fruit', period: 'day', number: 5, unit: 'portions' },
      { aim: 'Cook at home', period: 'week', number: 4, unit: 'times' },
    ],
  },
  {
    id: 'sport',
    name: 'Sport',
    Icon: Dumbbell,
    ideas: [
      { aim: 'Walk', period: 'day', number: 8000, unit: 'steps' },
      { aim: 'Train', period: 'week', number: 3, unit: 'times' },
      { aim: 'Run', period: 'year', number: 300, unit: 'km' },
    ],
  },
  {
    id: 'education',
    name: 'Education',
    Icon: GraduationCap,
    ideas: [
      { aim: 'Read', period: 'day', number: 20, unit: 'pages' },
      { aim: 'Learn new words', period: 'day', number: 10, unit: 'words' },
      { aim: 'Finish a course', period: 'year', number: 2, unit: 'courses' },
    ],
  },
  {
    id: 'family',
    name: 'Family',
    Icon: HeartHandshake,
    ideas: [
      { aim: 'Call my parents', period: 'week', number: 2, unit: 'times' },
      { aim: 'Eat together, phones away', period: 'week', number: 3, unit: 'times' },
      { aim: 'Keep a promise I made at home', period: 'month', number: 1 },
    ],
  },
]
