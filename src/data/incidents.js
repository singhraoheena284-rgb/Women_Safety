export const INCIDENTS = Array.from({ length: 100 }).map((_, idx) => {
  const locations = [
    'Main Building',
    'Central Library',
    'Hostel 10',
    'Hostel 11',
    'Hostel 15',
    'Hostel 16',
    'Student Activity Centre',
    'Convocation Hall',
    'Market Area',
    'Main Gate',
    'Powai Lake Path',
  ]

  const incidentTypes = [
    'Harassment',
    'Suspicious activity',
    'Phone snatching',
    'Stalking',
    'Verbal abuse',
    'Theft attempt',
  ]

  const lightingOptions = ['Good', 'Moderate', 'Poor']
  const crowdLevels = ['Low', 'Medium', 'High']
  const securityPresence = ['None', 'Occasional', 'Visible', 'Patrol']

  const rand = (arr) => arr[Math.floor(Math.random() * arr.length)]

  const baseDate = new Date(2024, 8, 1).getTime() // Sept 2024
  const offsetDays = Math.floor(Math.random() * 60)
  const timeOfDay = Math.floor(Math.random() * 24)

  return {
    id: idx + 1,
    location: rand(locations),
    incident_type: rand(incidentTypes),
    lighting_condition: rand(lightingOptions),
    crowd_level: rand(crowdLevels),
    security_presence: rand(securityPresence),
    timestamp: new Date(baseDate + offsetDays * 24 * 60 * 60 * 1000).setHours(timeOfDay, 0, 0, 0),
  }
})

