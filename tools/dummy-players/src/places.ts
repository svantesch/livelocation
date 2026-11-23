/** Ortsmitten in Schleswig-Holstein, verteilt über alle Kreise und kreisfreien Städte. */
export interface Place {
	name: string
	lat: number
	lng: number
}

export const PLACES: readonly Place[] = [
	{ name: 'Kiel', lat: 54.3233, lng: 10.1228 },
	{ name: 'Lübeck', lat: 53.8655, lng: 10.6866 },
	{ name: 'Flensburg', lat: 54.7837, lng: 9.4321 },
	{ name: 'Neumünster', lat: 54.0717, lng: 9.9846 },
	{ name: 'Husum', lat: 54.4858, lng: 9.0524 },
	{ name: 'Heide', lat: 54.1961, lng: 9.0933 },
	{ name: 'Rendsburg', lat: 54.3044, lng: 9.6634 },
	{ name: 'Schleswig', lat: 54.5153, lng: 9.5697 },
	{ name: 'Itzehoe', lat: 53.9251, lng: 9.5164 },
	{ name: 'Eckernförde', lat: 54.4697, lng: 9.8366 },
	{ name: 'Bad Segeberg', lat: 53.9356, lng: 10.3092 },
	{ name: 'Plön', lat: 54.1621, lng: 10.4214 },
	{ name: 'Eutin', lat: 54.1378, lng: 10.6181 },
	{ name: 'Ratzeburg', lat: 53.6996, lng: 10.7724 },
	{ name: 'Mölln', lat: 53.6281, lng: 10.6886 },
	{ name: 'Elmshorn', lat: 53.7537, lng: 9.6526 },
	{ name: 'Pinneberg', lat: 53.6603, lng: 9.7988 },
	{ name: 'Norderstedt', lat: 53.7064, lng: 9.9970 },
	{ name: 'Bad Oldesloe', lat: 53.8106, lng: 10.3742 },
	{ name: 'Niebüll', lat: 54.7884, lng: 8.8296 },
	{ name: 'Westerland (Sylt)', lat: 54.9079, lng: 8.3103 },
	{ name: 'Kappeln', lat: 54.6614, lng: 9.9311 },
	{ name: 'Neustadt in Holstein', lat: 54.1072, lng: 10.8158 },
	{ name: 'Burg auf Fehmarn', lat: 54.4381, lng: 11.1936 },
	{ name: 'Brunsbüttel', lat: 53.8964, lng: 9.1394 },
]
