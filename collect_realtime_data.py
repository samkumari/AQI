"""Collect current CPCB-method AQI estimates from Open-Meteo for monitored cities."""

from services.openmeteo_service import (
    CITIES,
    fetch_openmeteo_realtime,
    store_measurements,
)


def collect_all_cities():
    print("Collecting CPCB-method AQI estimates from Open-Meteo...")
    results = []
    for city in CITIES:
        measurement = fetch_openmeteo_realtime(city)
        if measurement is None:
            results.append({"city": city["name"], "status": "failed"})
            continue

        stored = store_measurements([measurement])
        results.append({
            "city": city["name"],
            "aqi": measurement["aqi"],
            "stored": stored > 0,
            "data_source": measurement["data_source"],
        })
        print("  {}: AQI={} ({})".format(
            city["name"], measurement["aqi"], measurement["data_source"]
        ))
    return results


if __name__ == "__main__":
    result = collect_all_cities()
    successful = sum(1 for item in result if item.get("stored"))
    print("Completed: {}/{} cities stored.".format(successful, len(result)))
