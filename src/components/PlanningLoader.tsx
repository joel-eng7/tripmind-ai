import { useTrip } from '../context/TripContext'
import { PlanningVisualization } from './3d/PlanningVisualization'

interface PlanningLoaderProps {
  cityName: string
  visible: boolean
}

export function PlanningLoader({ cityName, visible }: PlanningLoaderProps) {
  const { activeCityId } = useTrip()
  return (
    <PlanningVisualization cityId={activeCityId} cityName={cityName} visible={visible} />
  )
}
