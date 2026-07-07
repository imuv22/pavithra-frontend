import React from 'react';
import styles from "./metroguide.module.css";
import CustomSeparator from '../../components/maincomps/breadcrumbs/Breadcrumbs';
import breadcrumbStyle from '../../components/maincomps/breadcrumbs/breadcrumbs.module.css';

// Structured from metro.txt so the page can render a clean, responsive guide.
const metroLines = [
    {
        code: 'A',
        name: 'Blue Line',
        status: 'Under Construction',
        statusKey: 'construction',
        color: '#156fd3',
        surface: 'linear-gradient(145deg, rgba(21, 111, 211, 0.13), rgba(255, 255, 255, 0.95))',
        stations: [
            'Central Silk Board',
            'HSR Layout',
            'Agara',
            'Ibbaluru',
            'Bellandur',
            'Kadubeesanahalli',
            'Kodibeesanahalli',
            'Marathahalli',
            'ISRO',
            'Doddanekundi',
            'DRDO Sports Complex',
            'Sarasvathi Nagar',
            'Krishnarajapura (KR Puram)',
            'Kasturi Nagar',
            'Horamavu',
            'HRBR Layout',
            'Kalyan Nagar',
            'HBR Layout',
            'Nagawara',
            'Veerannapalya',
            'Kempapura',
            'Hebbala',
            'Kodigehalli',
            'Jakkur Cross',
            'Yelahanka',
            'Bagalur Cross',
            'Bettahalasuru',
            'Doddajala',
            'Airport City',
            'KIAL Terminals'
        ],
        interchanges: [
            { line: 'Yellow Line', station: 'Central Silk Board' },
            { line: 'Purple Line', station: 'KR Puram' },
            { line: 'Pink Line', station: 'Nagawara' },
            { line: 'KR Puram Railway Station', station: 'KR Puram' }
        ],
        hubs: [
            'Kempegowda International Airport',
            'Manyata Tech Park',
            'Marathahalli ORR Tech Hub',
            'Mahadevapura EPIP Zone',
            'KR Puram Railway Station',
            'Hebbal Business Corridor'
        ]
    },
    {
        code: 'B',
        name: 'Purple Line',
        status: 'Actively Operational',
        statusKey: 'operational',
        color: '#7b49c7',
        surface: 'linear-gradient(145deg, rgba(123, 73, 199, 0.12), rgba(255, 255, 255, 0.95))',
        stations: [
            'Whitefield (Kadugodi)',
            'Hopefarm Channasandra',
            'Kadugodi Tree Park',
            'Pattandur Agrahara',
            'Sri Sathya Sai Hospital',
            'Nallurhalli',
            'Kundalahalli',
            'Seetharamapalya',
            'Hoodi',
            'Garudacharpalya',
            'Singayyanapalya',
            'Krishnarajapura (KR Pura)',
            'Benniganahalli',
            'Baiyappanahalli',
            'Swami Vivekananda Road',
            'Indiranagar',
            'Halasuru',
            'Trinity',
            'MG Road',
            'Cubbon Park',
            'Dr. BR Ambedkar (Vidhana Soudha)',
            'Sir M. Visveshwaraya (Central College)',
            'Nadaprabhu Kempegowda (Majestic)',
            'City Railway Station',
            'Magadi Road',
            'Sri Balagangadharanatha Swamiji',
            'Vijayanagar',
            'Attiguppe',
            'Deepanjali Nagara',
            'Mysuru Road',
            'Pantharapalya-Nayandahalli',
            'Rajarajeshwari Nagar',
            'Jnanabharathi',
            'Pattanagere',
            'Kengeri Bus Terminal',
            'Kengeri',
            'Challaghatta'
        ],
        interchanges: [
            { line: 'Green Line', station: 'Nadaprabhu Kempegowda Station (Majestic)' },
            { line: 'Blue Line (upcoming)', station: 'Krishnarajapura (KR Pura)' },
            { line: 'Pink Line (upcoming)', station: 'MG Road' },
            { line: 'City Railway Station', station: 'Majestic' }
        ],
        hubs: [
            'ITPL & Whitefield Tech Park',
            'Bengaluru City Railway Station',
            'Kempegowda Bus Stand (Majestic)',
            'MG Road Commercial District',
            'Indiranagar Business Hub',
            'Kengeri Satellite Town'
        ]
    },
    {
        code: 'C',
        name: 'Yellow Line',
        status: 'Actively Operational',
        statusKey: 'operational',
        color: '#d9a300',
        surface: 'linear-gradient(145deg, rgba(217, 163, 0, 0.15), rgba(255, 255, 255, 0.96))',
        stations: [
            'Rashtreeya Vidyalaya Road (RV Road)',
            'Besigudde',
            'Jayadeva Hospital',
            'BTM Layout',
            'Central Silk Board',
            'Bommanahalli',
            'Hongasandra',
            'Kudlu Gate',
            'Singasandra',
            'Hosa Road',
            'Beratena Agrahara',
            'Electronic City',
            'Infosys Foundation Konappana Agrahara',
            'Huskur Road',
            'Hebbagodi',
            'Delta Electronics Bommasandra'
        ],
        interchanges: [
            { line: 'Green Line', station: 'RV Road' },
            { line: 'Pink Line (upcoming)', station: 'Jayadeva Hospital' },
            { line: 'Blue Line (upcoming)', station: 'Central Silk Board' }
        ],
        hubs: [
            'Electronic City: Infosys, Wipro, TCS',
            'Silk Board Junction',
            'BTM Layout & HSR Layout',
            'Bommasandra Industrial Estate',
            'Hebbagodi Industrial Area',
            'Kudlu Gate Commercial Hub'
        ]
    },
    {
        code: 'D',
        name: 'Pink Line',
        status: 'Trial Phase',
        statusKey: 'trial',
        color: '#de4f8f',
        surface: 'linear-gradient(145deg, rgba(222, 79, 143, 0.14), rgba(255, 255, 255, 0.95))',
        stations: [
            'Kalena Agrahara',
            'Hulimavu',
            'IIMB',
            'JP Nagar 4th Phase',
            'Jayadeva Hospital',
            'Tavarekere',
            'Dairy Circle',
            'Lakkasandra',
            'Langford Town',
            'National Military School',
            'Mahatma Gandhi Road (MG Road)',
            'Shivaji Nagar',
            'Cantonment',
            'Pottery Town',
            'Tannery Road',
            'Venkateshpura',
            'Kadugondanahalli',
            'Nagawara'
        ],
        interchanges: [
            { line: 'Purple Line', station: 'MG Road' },
            { line: 'Yellow Line', station: 'Jayadeva Hospital' },
            { line: 'Blue Line (upcoming)', station: 'Nagawara' },
            { line: 'Cantonment Railway Station', station: 'Cantonment' }
        ],
        hubs: [
            'Bengaluru Cantonment Railway Station',
            'Shivajinagar Bus Stand',
            'JP Nagar Commercial Hub',
            'MG Road Business District',
            "St. John's Hospital",
            'Nagawara Residential Hub'
        ]
    },
    {
        code: 'E',
        name: 'Green Line',
        status: 'Actively Operational',
        statusKey: 'operational',
        color: '#2c9d56',
        surface: 'linear-gradient(145deg, rgba(44, 157, 86, 0.14), rgba(255, 255, 255, 0.95))',
        stations: [
            'Madavara',
            'Chikkabidarakallu',
            'Manjunatha Nagar',
            'Nagasandra',
            'Dasarahalli',
            'Jalahalli',
            'Peenya Industry',
            'Peenya',
            'Goraguntepalya',
            'Yeshwanthpur',
            'Sandal Soap Factory',
            'Mahalakshmi',
            'Rajajinagar',
            'Kuvempu Road',
            'Srirampura',
            'Mantri Square Sampige Road',
            'Nadaprabhu Kempegowda (Majestic)',
            'Chickpete',
            'Krishna Rajendra (KR) Market',
            'National College',
            'Lalbagh',
            'South End Circle',
            'Jayanagara',
            'Rashtreeya Vidyalaya (RV) Road',
            'Banashankari',
            'Jaya Prakash Nagar',
            'Yelachenahalli',
            'Konanakunte Cross',
            'Doddakallasandra',
            'Vajrahalli',
            'Thalaghattapura',
            'Silk Institute'
        ],
        interchanges: [
            { line: 'Purple Line', station: 'Majestic' },
            { line: 'Yellow Line', station: 'RV Road' },
            { line: 'Yeshwanthpur Railway Junction', station: 'Yeshwanthpur' }
        ],
        hubs: [
            'Peenya Industrial Estate',
            'Yeshwanthpur Railway Junction',
            'BIEC Exhibition Centre',
            'Malleshwaram Commercial Hub',
            'KR Market Wholesale Hub',
            'Bangalore University Campus'
        ]
    }
];

const totalStations = metroLines.reduce((count, line) => count + line.stations.length, 0);
const operationalLines = metroLines.filter((line) => line.statusKey === 'operational').length;
const growingLines = metroLines.filter((line) => line.statusKey !== 'operational').length;

const MetroGuide = () => {

    return (
        <>
            <div className={breadcrumbStyle.breadcrumbStyle}>
                <CustomSeparator home="Home" type="Metro Guide" />
            </div>

            <div className={styles.metroPage}>
                <section className={styles.heroSection}>
                    <div className={styles.heroCopy}>
                        <p className={styles.eyebrow}>Urban Transit Snapshot</p>
                        <h1>Bengaluru Metro Guide</h1>
                        <p className={styles.heroText}>
                            Explore all five featured metro corridors with their current status, interchange stations,
                            city hubs, and full stop-by-stop coverage.
                        </p>

                        <div className={styles.quickLinks}>
                            {metroLines.map((line) => (
                                <a
                                    key={line.code}
                                    href={`#line-${line.code}`}
                                    className={styles.quickLink}
                                    style={{ '--line-accent': line.color }}
                                >
                                    <span className={styles.quickBadge}>{line.code}</span>
                                    <span>{line.name}</span>
                                </a>
                            ))}
                        </div>
                    </div>

                    <div className={styles.heroStats}>
                        <div className={styles.statCard}>
                            <span className={styles.statValue}>{metroLines.length}</span>
                            <span className={styles.statLabel}>Metro lines covered</span>
                        </div>
                        <div className={styles.statCard}>
                            <span className={styles.statValue}>{totalStations}</span>
                            <span className={styles.statLabel}>Stations listed</span>
                        </div>
                        <div className={styles.statCard}>
                            <span className={styles.statValue}>{operationalLines}</span>
                            <span className={styles.statLabel}>Active corridors</span>
                        </div>
                        <div className={styles.statCard}>
                            <span className={styles.statValue}>{growingLines}</span>
                            <span className={styles.statLabel}>Expansion corridors</span>
                        </div>
                    </div>
                </section>

                <section className={styles.linesGrid}>
                    {metroLines.map((line) => (
                        <article
                            key={line.code}
                            id={`line-${line.code}`}
                            className={styles.lineCard}
                            style={{
                                '--line-accent': line.color,
                                '--line-surface': line.surface
                            }}
                        >
                            <div className={styles.lineHeader}>
                                <div className={styles.lineIdentity}>
                                    <span className={styles.lineBadge}>{line.code}</span>
                                    <div>
                                        <p className={styles.lineLabel}>Metro Corridor {line.code}</p>
                                        <h2>{line.name}</h2>
                                    </div>
                                </div>
                                <span className={`${styles.statusPill} ${styles[line.statusKey]}`}>
                                    {line.status}
                                </span>
                            </div>

                            <div className={styles.routeMeta}>
                                <div className={styles.metaItem}>
                                    <span>Start</span>
                                    <p>{line.stations[0]}</p>
                                </div>
                                <div className={styles.metaItem}>
                                    <span>End</span>
                                    <p>{line.stations[line.stations.length - 1]}</p>
                                </div>
                                <div className={styles.metaItem}>
                                    <span>Stations</span>
                                    <p>{line.stations.length}</p>
                                </div>
                            </div>

                            <div className={styles.infoGrid}>
                                <div className={styles.infoPanel}>
                                    <div className={styles.panelHead}>
                                        <h3>Interchanges</h3>
                                        <span>{line.interchanges.length}</span>
                                    </div>
                                    <ul className={styles.detailList}>
                                        {line.interchanges.map((item) => (
                                            <li key={`${line.code}-${item.line}-${item.station}`}>
                                                <strong>{item.line}</strong>
                                                <span>{item.station}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                <div className={styles.infoPanel}>
                                    <div className={styles.panelHead}>
                                        <h3>Key Hubs</h3>
                                        <span>{line.hubs.length}</span>
                                    </div>
                                    <ul className={styles.hubList}>
                                        {line.hubs.map((hub) => (
                                            <li key={`${line.code}-${hub}`}>{hub}</li>
                                        ))}
                                    </ul>
                                </div>
                            </div>

                            <div className={styles.stationsPanel}>
                                <div className={styles.panelHead}>
                                    <h3>All Stations</h3>
                                    <span>{line.stations.length} stops</span>
                                </div>
                                <ol className={styles.stationList}>
                                    {line.stations.map((station, index) => (
                                        <li key={`${line.code}-${station}`} className={styles.stationItem}>
                                            <span className={styles.stationIndex}>{index + 1}</span>
                                            <span className={styles.stationName}>{station}</span>
                                        </li>
                                    ))}
                                </ol>
                            </div>
                        </article>
                    ))}
                </section>
            </div>
        </>
    );
};

export default MetroGuide;
