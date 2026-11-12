export function ComparePrices({ links, label }) {
  return <div className="compare-prices" role="group" aria-label={"Compare prices for " + label}>
    <strong>Compare prices</strong>
    <ul>{links.map(({ label, href }) => <li key={href}>
      <a href={href} target="_blank" rel="noopener noreferrer nofollow">{label}<span className="sr-only"> (opens in a new tab)</span></a>
    </li>)}</ul>
    <small>Prices change often. Check the site, then enter the price you find.</small>
  </div>;
}
