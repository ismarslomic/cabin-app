import { Block } from 'framework7-react'

// A visit that is not in the data of its year: a wrong link, or the reservation was edited or
// deleted meanwhile (the server then clears its trips).
export default function VisitNotFound() {
  return (
    <Block className="text-align-center">
      <p>Fant ikke besøket</p>
    </Block>
  )
}
