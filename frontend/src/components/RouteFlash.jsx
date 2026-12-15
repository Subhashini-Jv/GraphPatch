import { useLocation } from 'react-router-dom'

// After-Effects-style transition: on every screen change a light streak wipes across with a soft bloom.
export default function RouteFlash() {
  const { pathname } = useLocation()
  return <div className="route-flash" key={pathname} aria-hidden="true"><i /><i /><i /></div>
}
