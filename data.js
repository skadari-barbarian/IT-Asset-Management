let assets = [];
let employees = [];
let assignments = [];
let licenses = [];
let offboardingCases = [];
let offboardingEvents = [];
const ASSET_STATUES = [
    "Available",
    "Assigned",
    "Under Maintenance",
    "Retired",
    "Unavailable"
];
function matchAssetStaus(assetStatus,filterStatus){
    if(!filterStatus){
        return true;
    }
    if(filterStatus === "Unavailable"){
        return assetStatus !=="Available";
    }
    return assetStatus === filterStatus
}
// Save data
function saveData() {
    const entries = [
        ["assets", assets],
        ["employees", employees],
        ["assignments", assignments],
        ["licenses", licenses],
        ["offboardingCases", offboardingCases],
        ["offboardingEvents", offboardingEvents]
    ].map(([key, value]) => [key, JSON.stringify(value)]);
    const previousValues = entries.map(([key]) => [key, localStorage.getItem(key)]);

    try {
        entries.forEach(([key, value]) => localStorage.setItem(key, value));
    } catch (error) {
        previousValues.forEach(([key, value]) => {
            if (value === null) {
                localStorage.removeItem(key);
            } else {
                localStorage.setItem(key, value);
            }
        });
        throw error;
    }
}
// Load data
function loadData() {
    assets = JSON.parse(localStorage.getItem("assets")) || [];
    employees = JSON.parse(localStorage.getItem("employees")) || [];
    assignments = JSON.parse(localStorage.getItem("assignments")) || [];
    licenses = JSON.parse(localStorage.getItem("licenses")) || [];
    offboardingCases = JSON.parse(localStorage.getItem("offboardingCases")) || [];
    offboardingEvents = JSON.parse(localStorage.getItem("offboardingEvents")) || [];
}