const tourSteps = [
  {
    target: '[data-tour="welcome"]',
    title: 'Your Dashboard',
    content: 'This is your home base. Track applications, manage saved jobs, and see important tasks at a glance.',
    placement: 'bottom',
    disableBeacon: true,
  },
  {
    target: '[data-tour="nav-explore"]',
    title: 'Explore Jobs',
    content: 'Browse AI and remote roles from top companies. Filter by skills, location, and job type.',
    placement: 'right',
    disableBeacon: true,
  },
  {
    target: '[data-tour="nav-profile"]',
    title: 'Your Profile',
    content: 'Keep your profile complete and up to date. Stronger profiles get more visibility to recruiters.',
    placement: 'right',
    disableBeacon: true,
  },
  {
    target: '[data-tour="nav-refer"]',
    title: 'Refer Friends',
    content: 'Share your referral link and climb the leaderboard. Help your network find great opportunities.',
    placement: 'right',
    disableBeacon: true,
  },
  {
    target: '[data-tour="task-cards"]',
    title: 'Important Tasks',
    content: 'These cards show what you need to do next — complete your profile, upload a resume, or link LinkedIn.',
    placement: 'bottom',
    disableBeacon: true,
  },
  {
    target: '[data-tour="profile-stats"]',
    title: 'Profile Snapshot',
    content: 'A quick view of your profile completeness. Aim to fill all sections for maximum visibility.',
    placement: 'top',
    disableBeacon: true,
  },
];

export default tourSteps;
