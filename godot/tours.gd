extends RefCounted
## Guided tours: each stop opens a body, a galaxy or the Local Group and reads one fact in Thai and English.

const TOURS := [
	{
		"id": "solar-system",
		"title": ["ระบบสุริยะของเรา", "Our Solar System"],
		"stops": [
			["sun", "ดวงอาทิตย์เป็นดาวฤกษ์ธรรมดาดวงหนึ่ง แต่มีมวลราว 99.8% ของทั้งระบบสุริยะ", "The Sun is an ordinary star, yet it holds about 99.8% of the Solar System's mass."],
			["mercury", "ดาวพุธอยู่ใกล้ดวงอาทิตย์ที่สุด กลางวันร้อนกว่า 400 °C แต่กลางคืนเย็นจัด เพราะแทบไม่มีอากาศเก็บความร้อน", "Mercury is closest to the Sun. Days pass 400 °C, but nights freeze because it has almost no air to hold the heat."],
			["venus", "ดาวศุกร์ร้อนที่สุดในระบบสุริยะ อากาศหนาทึบของมันกักความร้อนไว้ที่ราว 465 °C", "Venus is the hottest planet. Its thick air traps heat at about 465 °C."],
			["earth", "โลกเป็นดาวดวงเดียวที่เรารู้ว่ามีน้ำเป็นของเหลวบนพื้นผิวและมีสิ่งมีชีวิต", "Earth is the only world known to have liquid water on its surface and life."],
			["moon", "ดวงจันทร์หันด้านเดิมเข้าหาโลกเสมอ เพราะหมุนรอบตัวเองหนึ่งรอบพอดีกับเวลาที่โคจรรอบโลก", "The Moon always shows us the same face, because it turns once in the time it takes to go around Earth."],
			["mars", "ดาวอังคารมีโอลิมปัสมอนส์ ภูเขาไฟที่ใหญ่ที่สุดในระบบสุริยะ สีแดงมาจากสนิมเหล็กในฝุ่น", "Mars has Olympus Mons, the largest volcano in the Solar System. Its red comes from rusty iron in the dust."],
			["jupiter", "ดาวพฤหัสบดีใหญ่ที่สุด จุดแดงใหญ่คือพายุที่กว้างกว่าโลก และมีคนเฝ้าดูมาตั้งแต่อย่างน้อยปี ค.ศ. 1830", "Jupiter is the largest planet. The Great Red Spot is a storm wider than Earth, watched since at least 1830."],
			["saturn", "วงแหวนของดาวเสาร์คือก้อนน้ำแข็งนับไม่ถ้วน กว้างราว 270,000 กม. แต่หลายส่วนหนาเพียงราว 10 เมตร", "Saturn's rings are countless pieces of ice, about 270,000 km across but in many places only about 10 m thick."],
			["uranus", "ดาวยูเรนัสนอนตะแคงหมุน แกนของมันเอียงราว 98 องศา", "Uranus spins on its side, its axis tipped about 98 degrees."],
			["neptune", "ดาวเนปจูนมีลมแรงที่สุดในระบบสุริยะ เร็วกว่า 2,000 กม. ต่อชั่วโมง", "Neptune has the fastest winds in the Solar System, over 2,000 km an hour."],
			["pluto", "ดาวพลูโตมีที่ราบน้ำแข็งรูปหัวใจ ยาน New Horizons บินผ่านและถ่ายภาพไว้เมื่อปี ค.ศ. 2015", "Pluto has a heart-shaped plain of ice. New Horizons flew past and photographed it in 2015."],
		],
	},
	{
		"id": "moons",
		"title": ["ดวงจันทร์น่าทึ่ง", "Remarkable moons"],
		"stops": [
			["io", "ไอโอมีภูเขาไฟคุกรุ่นมากที่สุดในระบบสุริยะ แรงไทดัลจากดาวพฤหัสบดีบีบให้ภายในร้อนตลอดเวลา", "Io is the most volcanic world in the Solar System. Jupiter's tides keep squeezing its interior hot."],
			["europa", "ใต้เปลือกน้ำแข็งของยูโรปาน่าจะมีมหาสมุทรน้ำเค็ม ที่อาจมีน้ำมากกว่ามหาสมุทรทั้งหมดบนโลก", "Under Europa's ice there is likely a salty ocean that may hold more water than all of Earth's oceans."],
			["ganymede", "แกนีมีดเป็นดวงจันทร์ที่ใหญ่ที่สุด ใหญ่กว่าดาวพุธเสียอีก และมีสนามแม่เหล็กของตัวเอง", "Ganymede is the largest moon, wider than Mercury, and has its own magnetic field."],
			["titan", "ไททันมีอากาศหนากว่าโลก และมีทะเลสาบมีเทนเหลวบนพื้นผิว", "Titan has air thicker than Earth's and lakes of liquid methane on its surface."],
			["enceladus", "เอนเซลาดัสพ่นไอน้ำและเกล็ดน้ำแข็งออกมาจากรอยแตกใกล้ขั้วใต้", "Enceladus sprays water vapor and ice from cracks near its south pole."],
			["triton", "ไทรทันโคจรสวนทางกับการหมุนของดาวเนปจูน จึงน่าจะเป็นวัตถุจากแถบไคเปอร์ที่ถูกจับไว้", "Triton orbits against Neptune's spin, so it was probably captured from the Kuiper belt."],
		],
	},
	{
		"id": "exoplanets",
		"title": ["ดาวเคราะห์รอบดาวดวงอื่น", "Worlds around other stars"],
		"stops": [
			["51-peg-b", "51 Peg b เป็นดาวเคราะห์ดวงแรกที่พบรอบดาวคล้ายดวงอาทิตย์ เมื่อปี ค.ศ. 1995 มันโคจรครบรอบในเวลาเพียง 4 วัน", "51 Peg b was the first planet found around a Sun-like star, in 1995. It goes around in just 4 days."],
			["proxima-centauri-b", "พรอกซิมาเซนทอรี บี โคจรรอบดาวฤกษ์ที่ใกล้ดวงอาทิตย์ที่สุด ห่างจากเราราว 4.2 ปีแสง", "Proxima Centauri b orbits the star nearest the Sun, about 4.2 light-years away."],
			["trappist-1-e", "ระบบแทรปพิสต์-1 มีดาวเคราะห์ขนาดใกล้โลก 7 ดวง ดวง e อยู่ในเขตที่น้ำอาจเป็นของเหลวได้", "TRAPPIST-1 has seven Earth-sized planets. Planet e lies where water could stay liquid."],
			["kepler-452-b", "เคปเลอร์-452 บี โคจรรอบดาวคล้ายดวงอาทิตย์ หนึ่งปีของมันยาวราว 385 วัน", "Kepler-452 b orbits a Sun-like star, and its year lasts about 385 days."],
			["55-cnc-e", "55 Cnc e อยู่ใกล้ดาวฤกษ์มาก จนหนึ่งปีสั้นกว่าหนึ่งวันบนโลก และพื้นผิวน่าจะเป็นลาวา", "55 Cnc e is so close to its star that its year is shorter than an Earth day, and its surface is probably lava."],
			["hd-189733-b", "HD 189733 b เป็นดาวพฤหัสร้อนสีน้ำเงิน กล้องฮับเบิลวัดสีของมันได้เมื่อปี ค.ศ. 2013", "HD 189733 b is a deep blue hot Jupiter. Hubble measured its color in 2013."],
			["wasp-12-b", "ดาวฤกษ์ของ WASP-12 b กำลังดึงแก๊สออกจากดาวเคราะห์ดวงนี้ และวงโคจรของมันค่อย ๆ หดเข้าหาดาวฤกษ์", "WASP-12 b's star is pulling gas off it, and its orbit is slowly shrinking."],
		],
	},
	{
		"id": "galaxies",
		"title": ["จากบ้านสู่กาแล็กซีอื่น", "From home to other galaxies"],
		"stops": [
			["milky-way", "ทางช้างเผือกเป็นกาแล็กซีกังหันมีคาน ดวงอาทิตย์อยู่ห่างจากใจกลางราว 26,000 ปีแสง", "The Milky Way is a barred spiral. The Sun is about 26,000 light-years from its center."],
			["large-magellanic-cloud", "เมฆแมเจลแลนใหญ่เป็นกาแล็กซีบริวารของทางช้างเผือก มองเห็นด้วยตาเปล่าจากซีกโลกใต้", "The Large Magellanic Cloud is a satellite of the Milky Way, seen with the naked eye from the southern sky."],
			["local-group", "ทางช้างเผือก แอนดรอเมดา และกาแล็กซีสามเหลี่ยมเป็นสมาชิกใหญ่ของกลุ่มท้องถิ่น สมาชิกที่เหลือส่วนใหญ่เป็นกาแล็กซีแคระ", "The Milky Way, Andromeda and Triangulum are the big members of the Local Group. Most of the rest are dwarf galaxies."],
			["andromeda", "แอนดรอเมดาอยู่ห่างราว 2.5 ล้านปีแสง เป็นหนึ่งในสิ่งที่ไกลที่สุดที่มองเห็นได้ด้วยตาเปล่า และกำลังเคลื่อนเข้าหาเรา", "Andromeda, about 2.5 million light-years away, is among the farthest things the naked eye can see, and it is moving toward us."],
			["m87", "ใจกลาง M87 มีหลุมดำมวลราว 6,500 ล้านเท่าของดวงอาทิตย์ ภาพเงาหลุมดำภาพแรกในปี ค.ศ. 2019 ถ่ายจากที่นี่", "M87 has a black hole of about 6.5 billion Suns at its heart. The first image of a black hole's shadow, in 2019, came from here."],
			["m104", "กาแล็กซีหมวกปีกกว้างมีแถบฝุ่นพาดกลาง เพราะเราเห็นจานของมันเกือบตะแคงข้าง", "A dark lane of dust crosses the Sombrero Galaxy because we see its disk almost edge-on."],
		],
	},
]
