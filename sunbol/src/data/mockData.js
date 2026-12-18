
export const soilData = {
  ph: 6.5,
  nitrogen: 42,
  phosphorus: 28,
  potassium: 35,
  moisture: 38.5,
  temperature: 22.1,
};

export const robotData = {
  status: "Ready",
  battery: 85,
  connection: "Connected",
  movement: "Stopped",
  speed: 0,
};

export const recommendations = [
  {
    type: "warning",
    title: "Check soil moisture",
    message: "Check moisture near the plant roots before deciding to irrigate.",
  },
  {
    type: "normal",
    title: "Soil pH is acceptable",
    message: "The current sample shows a pH level of 6.5.",
  },
  {
    type: "warning",
    title: "Review nitrogen level",
    message: "Check crop requirements before applying any fertilizer.",
  },
];

export const scanHistory = [
  {
    date: "2026-12-10",
    time: "09:30 AM",
    location: "Farm Section A",
    ph: 6.5,
    nitrogen: 42,
    phosphorus: 28,
    potassium: 35,
    moisture: 38.5,
    result: "Normal",
  },
  {
    date: "2026-12-09",
    time: "11:15 AM",
    location: "Farm Section B",
    ph: 8.1,
    nitrogen: 18,
    phosphorus: 12,
    potassium: 20,
    moisture: 19,
    result: "Needs Attention",
  },
  {
    date: "2026-12-08",
    time: "02:45 PM",
    location: "Farm Section C",
    ph: 6.8,
    nitrogen: 45,
    phosphorus: 30,
    potassium: 38,
    moisture: 42,
    result: "Normal",
  },
];
