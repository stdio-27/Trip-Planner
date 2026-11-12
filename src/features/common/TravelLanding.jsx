import { Reveal } from "./Reveal.jsx";

function Arrow() {
  return <span aria-hidden="true">↗</span>;
}

function TravelIcon({ kind }) {
  const paths = {
    compass: (
      <>
        <circle cx="24" cy="24" r="18" />
        <path d="m31 17-5 13-9 1 5-13 9-1Z" />
        <path d="m22 18 4 12" />
      </>
    ),
    route: (
      <>
        <circle cx="11" cy="35" r="4" />
        <circle cx="37" cy="12" r="4" />
        <path d="M15 35h16a7 7 0 0 0 0-14H17a5 5 0 0 1 0-10h16" />
      </>
    ),
    sparkle: (
      <>
        <path d="m24 4 5.5 14.5L44 24l-14.5 5.5L24 44l-5.5-14.5L4 24l14.5-5.5L24 4Z" />
        <path d="M38 4v8M34 8h8" />
      </>
    ),
  };
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[kind]}
    </svg>
  );
}

export function TravelHeader({ mode }) {
  return (
    <>
      <a className="skip-link" href="#planner">
        Skip to trip planner
      </a>
      <header className="site-header">
        <a className="brand" href="/" aria-label="Super Travel home">
          SUPER TRAVEL
          <span className="brand-dot" aria-hidden="true" />
        </a>
        <nav className="main-nav" aria-label="Main navigation">
          <a href="#approach">The approach</a>
          <a href="#destinations">Destinations</a>
          <a href="#planner">Your journey</a>
        </nav>
        <div className="header-actions">
          {mode === "demo" && (
            <span className="demo-badge" role="status">
              Demo data
            </span>
          )}
          <a className="nav-cta" href="#planner">
            Let’s go <Arrow />
          </a>
        </div>
      </header>
    </>
  );
}

const services = [
  {
    number: "01",
    icon: "compass",
    title: "A PLACE THAT GETS YOU.",
    text: "Big-city energy or a slower kind of escape. Start with the places that make you feel something.",
  },
  {
    number: "02",
    icon: "route",
    title: "THE LONG WAY. YOUR WAY.",
    text: "Compare journeys, find your pace, and bring your own idea of comfort. Every choice is yours.",
  },
  {
    number: "03",
    icon: "sparkle",
    title: "LESS PLANNING. MORE LIVING.",
    text: "Routes, estimates, and a day-by-day itinerary. Bring the details together, then make them your own.",
  },
];
const places = [
  {
    id: "kerala",
    category: "THE SLOW LIFE",
    title: "A softer side of Kerala.",
    tags: "Backwaters · Nature · Unhurried days",
    alt: "A boat on Kerala’s palm-lined backwaters",
  },
  {
    id: "jaipur",
    category: "COLOUR & CULTURE",
    title: "Fall for the Pink City.",
    tags: "Jaipur · Architecture · Culture",
    alt: "The intricate pink sandstone facade of Hawa Mahal in Jaipur",
  },
  {
    id: "ladakh",
    category: "ROOM TO BREATHE",
    title: "A little closer to the sky.",
    tags: "Ladakh · Mountains · Wide-open spaces",
    alt: "Pangong Lake surrounded by the mountains of Ladakh",
  },
  {
    id: "agra",
    category: "TIMELESS WONDERS",
    title: "Some things stay with you.",
    tags: "Agra · Heritage · A sense of wonder",
    alt: "The Taj Mahal reflected in its long garden pool",
  },
];

export function TravelIntro() {
  return (
    <>
      <section
        className="travel-hero section-grid"
        aria-labelledby="travel-title"
      >
        <Reveal className="hero-copy">
          <div className="utility-label hero-kicker">
            <span className="small-line" /> NOT ALL JOURNEYS ARE CREATED EQUAL.
          </div>
          <h1 id="travel-title">
            GO
            <br />
            <em>beyond.</em>
          </h1>
          <p>
            For the places that move you.
            <br />
            And the journeys that feel like you.
          </p>
          <a className="arrow-cta" href="#planner">
            Find your extraordinary <Arrow />
          </a>
        </Reveal>
        <Reveal className="hero-visual">
          <a
            className="hero-image photo-link"
            href="#destinations"
            aria-label="Find inspiration for your next journey"
          >
            <img
              className="travel-photo"
              src="/images/agra.webp"
              alt="The Taj Mahal and its reflection in Agra, India"
              width="1100"
              height="733"
              fetchPriority="high"
            />
          </a>
          <div className="concierge-badge">
            <span className="badge-number">01</span>
            <span>
              YOUR NEXT
              <br />
              CHAPTER
            </span>
            <Arrow />
          </div>
          <div className="photo-caption utility-label">
            <span>A MOMENT IN AGRA</span>
            <span>INDIA, ALWAYS EXTRAORDINARY.</span>
          </div>
        </Reveal>
        <div className="hero-footnote utility-label">
          <span>THOUGHTFUL PLANS. REMARKABLE POSSIBILITIES.</span>
          <a href="#approach">
            SCROLL TO DISCOVER <span aria-hidden="true">↓</span>
          </a>
        </div>
      </section>

      <section
        className="approach-section section-padding"
        id="approach"
        aria-labelledby="approach-title"
      >
        <Reveal className="section-heading section-grid">
          <span className="utility-label section-index">
            01 / THE SUPER APPROACH
          </span>
          <h2 id="approach-title">
            A LITTLE LESS ORDINARY.
            <br />
            <em>A lot more you.</em>
          </h2>
          <p>
            Good travel isn’t about ticking boxes. It’s about making room for
            what matters to you.
          </p>
        </Reveal>
        <div className="services-grid">
          {services.map((service) => (
            <Reveal className="service-card" key={service.number}>
              <div className="service-top">
                <TravelIcon kind={service.icon} />
                <span className="utility-label">/{service.number}</span>
              </div>
              <h3>{service.title}</h3>
              <p>{service.text}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section
        className="destinations-section section-padding"
        id="destinations"
        aria-labelledby="destinations-title"
      >
        <Reveal className="section-heading section-grid">
          <span className="utility-label section-index">
            02 / YOUR NEXT SOMEWHERE
          </span>
          <h2 id="destinations-title">
            GET A LITTLE
            <br />
            <em>carried away.</em>
          </h2>
          <p>
            A few places to start dreaming. Where you go from here is entirely
            up to you.
          </p>
        </Reveal>
        <div className="destinations-grid">
          {places.map((place, index) => (
            <Reveal className="destination-card" key={place.id}>
              <a
                className="destination-image photo-link"
                href="#planner"
                id={`place-${place.id}`}
                aria-label={`Plan a trip inspired by ${place.id === "agra" ? "Agra" : place.id === "jaipur" ? "Jaipur" : place.id === "kerala" ? "Kerala" : "Ladakh"}`}
              >
                <img
                  className="travel-photo"
                  src={`/images/${place.id}.webp`}
                  alt={place.alt}
                  width="1100"
                  height={place.id === "ladakh" ? "619" : "733"}
                  loading="lazy"
                />
                <span className="view-place">
                  PLAN A TRIP
                  <Arrow />
                </span>
                <span className="image-index utility-label" aria-hidden="true">
                  0{index + 1}
                </span>
              </a>
              <div className="destination-meta">
                <span className="utility-label">{place.category}</span>
                <Arrow />
              </div>
              <h3>{place.title}</h3>
              <p>{place.tags}</p>
            </Reveal>
          ))}
        </div>
        <p className="inspiration-note">
          A little inspiration, not a fixed itinerary. Build your own journey
          below.
        </p>
      </section>
    </>
  );
}

export function PlannerIntro() {
  return (
    <Reveal className="planner-intro">
      <span className="utility-label">03 / LET’S MAKE IT YOURS</span>
      <h2>
        YOUR NEXT CHAPTER.
        <br />
        <em>Starts right here.</em>
      </h2>
      <p>
        A destination, a few preferences, and a world of possibilities.
        <br />
        AI-assisted plans. Editable estimates. Always your call.
      </p>
    </Reveal>
  );
}

export function TravelOutro() {
  return (
    <section
      className="travel-outro section-padding"
      aria-labelledby="outro-title"
    >
      <Reveal>
        <span className="utility-label">
          LESS OF THE SAME. MORE OF THE WORLD.
        </span>
        <h2 id="outro-title">
          LIFE’S TOO SHORT
          <br />
          FOR <em>ordinary.</em>
        </h2>
        <a className="button button-primary" href="#planner">
          Make your next move <Arrow />
        </a>
      </Reveal>
    </section>
  );
}

export function TravelFooter() {
  return (
    <footer className="site-footer section-padding" id="about">
      <div className="footer-grid">
        <div className="footer-mission">
          <a className="footer-brand" href="/">
            SUPER
            <br />
            TRAVEL<span>.</span>
          </a>
          <p>
            For curious minds and open hearts.
            <br />A more personal way to plan your way
            <br />
            through an extraordinary India.
          </p>
        </div>
        <nav className="footer-column" aria-label="Footer navigation">
          <h2>EXPLORE</h2>
          <a href="#approach">Our approach</a>
          <a href="#destinations">The inspiration</a>
          <a href="#planner">Plan a trip</a>
        </nav>
        <div className="footer-column">
          <h2>SOMEWHERE</h2>
          <a href="#place-jaipur">Jaipur</a>
          <a href="#place-kerala">Kerala</a>
          <a href="#place-ladakh">Ladakh</a>
          <a href="#place-agra">Agra</a>
        </div>
        <div className="footer-column footer-details">
          <h2>THE DETAILS</h2>
          <a
            href="/docs/DATA_SOURCES.md"
            target="_blank"
            rel="noopener noreferrer"
          >
            Data & photo credits <Arrow />
          </a>
          <p>
            Open-Meteo · GeoNames · LGD
            <br />
            OurAirports · datameet · OpenFlights
          </p>
          <p>
            AI estimates, not live prices.
            <br />
            Verify before you go.
          </p>
        </div>
      </div>
      <div className="footer-bottom utility-label">
        <span>
          © {new Date().getFullYear()} SUPER TRAVEL. MADE FOR THE WAY YOU
          WANDER.
        </span>
        <a
          href="/docs/DATA_SOURCES.md"
          target="_blank"
          rel="noopener noreferrer"
        >
          SOURCES & ATTRIBUTION <Arrow />
        </a>
        <a href="#travel-title">BACK TO TOP ↑</a>
      </div>
    </footer>
  );
}
