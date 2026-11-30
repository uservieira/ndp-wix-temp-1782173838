// Real Google reviews only, copied verbatim from the Google Business Profile.
// Add new ones as they come in; never edit wording or invent reviews.
export type Review = {
  author: string;
  rating: 1 | 2 | 3 | 4 | 5;
  date: string; // ISO date the review was posted
  text: string;
  // Optional shorter quote for tight spots (hero). Must be whole sentences lifted
  // word for word from `text`, in order, with nothing changed.
  excerpt?: string;
  source: 'Google';
};

export const REVIEWS: Review[] = [
  {
    author: 'Tom Anischko',
    rating: 5,
    date: '2026-11-25',
    text: "New Design Pro- We are extremely happy with the job this flooring company did installing our luxury Vinyl Flooring! The workmanship was excellent, the attention to detail was outstanding and the finished floors looked beautiful. The entire process went smoothly. We couldn't be more pleased with the result. The transition pieces were perfect. They did a fantastic job, and we would highly recommend this company to anyone considering new flooring. If you are looking for quality work, honest pricing, and beautiful finished product,  look no further! New Design Pro is the only company I will use for flooring.  Great job, guy's, thanks, Daniel.",
    excerpt:
      'We are extremely happy with the job this flooring company did installing our luxury Vinyl Flooring! The workmanship was excellent, the attention to detail was outstanding and the finished floors looked beautiful.',
    source: 'Google',
  },
  {
    author: 'Homeowner, Central Florida',
    rating: 5,
    date: '2026-10-31',
    text: 'They made what seemed like a monumental task feel so easy, from beginning to end. Very professional, honest, and easy to communicate with. What impressed me the most was how he handled any challenges along the way. Instead of just telling us there was a problem, he would say, ‘There’s a problem, and this is what we’re going to do to fix it.’ Brilliant! Because that’s exactly what a homeowner wants to hear, especially when you live on the other side of the country and can’t be there in person.',
    source: 'Google',
  },
  {
    author: 'Cris Karabin',
    rating: 5,
    date: '2026-09-28',
    text: 'Daniel’s work was beyond amazing. Him and his crew came on time, gave a great quote, and took care of everything based on an AI picture I made! They blew it out of the park, definitely worth the money, and the 5 stars.',
    source: 'Google',
  },
  {
    author: 'Armando',
    rating: 5,
    date: '2026-09-25',
    text: 'Daniel is very talented professional, with attention to details and always finds solutions and alternatives when needed. Very competitive price. Strongly recommended.',
    source: 'Google',
  },
];

// Review quoted under the hero buttons on / and /lvp. Chosen by hand, never by position:
// it must be a paying client with no family or business tie to the owner (FTC material
// connection). Tom Anischko: whole-house LVP in Lakeland, installed Nov 2026.
export const HERO_REVIEW: Review = REVIEWS.find((r) => r.author === 'Tom Anischko') as Review;

// Two-card review sections lower on the page skip the hero review so it is not shown twice.
export const STRIP_REVIEWS: Review[] = REVIEWS.filter((r) => r !== HERO_REVIEW).slice(0, 2);
