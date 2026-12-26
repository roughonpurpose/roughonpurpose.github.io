// Launch switches. Turn one on only when the person concerned has said yes.
// "npm run dev" shows switched-off items with a "waiting for a yes" tag. "npm run build" leaves them out completely.
// The held items themselves live in held/, which git ignores until its switch is on.
export const launch = {
  quotes: true,         // all three speakers said yes to their words            -> held/quotes.json
  labPhotos: true,      // our contact at the wind tunnel said yes to both photos -> held/photos/
  tunnelName: false,       // the same person said yes to their name                -> held/names.json
  groupPhoto: true,     // the three of us together, in "It started with a drone" -> held/photos/team.webp
  teamPhotos: false,    // add held/photos/daksh.webp, shaan.webp, shaurya.webp first
  video: '',            // paste the unlisted YouTube link between the quotes
  wordsApproved: false, // the team has rewritten the copy, mission, vision and values in its own words
  noindex: false,       // asks search engines to skip the site. Set to false when you want to be found.
  siteUrl: 'https://roughonpurpose.github.io/',          // the public address, for example https://name.github.io/aero/ . Share pictures need it.
};
export type Launch = typeof launch;
