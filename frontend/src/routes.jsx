import { Navigate } from 'react-router'
import { Achievements } from './sections/achievements/Achievements.jsx'
import { AchievementsNav } from './sections/achievements/AchievementsNav.jsx'
import { Check } from './sections/check/Check.jsx'
import { CheckNav } from './sections/check/CheckNav.jsx'
import { Overview } from './sections/overview/Overview.jsx'
import { OverviewNav } from './sections/overview/OverviewNav.jsx'
import { Plan } from './sections/plan/Plan.jsx'
import { PlanNav } from './sections/plan/PlanNav.jsx'
import { Profile } from './sections/profile/Profile.jsx'
import { ProfileNav } from './sections/profile/ProfileNav.jsx'
import { Reminders } from './sections/reminders/Reminders.jsx'
import { RemindersNav } from './sections/reminders/RemindersNav.jsx'
import { Trackers } from './sections/trackers/Trackers.jsx'
import { TrackersNav } from './sections/trackers/TrackersNav.jsx'
import { Broken } from './shell/Broken.jsx'
import { Shell } from './shell/Shell.jsx'

// A section is its page plus what the left sidebar shows while it is open.
export const routes = [
  {
    element: <Shell />,
    errorElement: <Broken />,
    children: [
      { path: '/', element: <Overview />, handle: { title: 'Overview', Nav: OverviewNav } },
      { path: '/plan/:goalId?', element: <Plan />, handle: { title: 'Plan', Nav: PlanNav } },
      { path: '/trackers/:trackerId?', element: <Trackers />, handle: { title: 'Trackers', Nav: TrackersNav } },
      { path: '/achievements', element: <Achievements />, handle: { title: 'Achievements', Nav: AchievementsNav } },
      { path: '/reminders', element: <Reminders />, handle: { title: 'Reminders', Nav: RemindersNav } },
      // Where a notification leads.
      { path: '/check', element: <Check />, handle: { title: 'Check', Nav: CheckNav } },
      { path: '/profile', element: <Profile />, handle: { title: 'Profile', Nav: ProfileNav } },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]
