import schedule
import time
from datetime import datetime

from services.openmeteo_service import (
    CITIES,
    fetch_openmeteo_historical,
    fetch_openmeteo_realtime,
    store_measurements,
)


class DataCollector:
    def __init__(self):
        self.locations = CITIES

    def collect_current_data(self):
        """Collect current CPCB-method estimates for monitored Indian cities."""
        print("Starting Open-Meteo collection at {}".format(datetime.now()))
        for city in self.locations:
            try:
                measurement = fetch_openmeteo_realtime(city)
                if measurement:
                    store_measurements([measurement])
                    print("Collected {}: India AQI estimate {}".format(city["name"], measurement["aqi"]))
                else:
                    print("No valid CPCB-method estimate for {}".format(city["name"]))
            except Exception as error:
                print("Collection failed for {}: {}".format(city["name"], error))

    def collect_historical_data(self, days: int = 30):
        """Collect rolling-window Open-Meteo model estimates for seeding."""
        print("Collecting {} days of Open-Meteo history...".format(days))
        for city in self.locations:
            try:
                measurements = fetch_openmeteo_historical(city, days)
                store_measurements(measurements)
                print("Stored {} historical readings for {}".format(len(measurements), city["name"]))
            except Exception as error:
                print("Historical collection failed for {}: {}".format(city["name"], error))

    def start_scheduled_collection(self):
        """Refresh model-derived current conditions hourly."""
        schedule.every().hour.do(self.collect_current_data)
        print("Started scheduled Open-Meteo collection (hourly)")
        while True:
            schedule.run_pending()
            time.sleep(60)


data_collector = DataCollector()

if __name__ == "__main__":
    data_collector.collect_historical_data(7)
    data_collector.start_scheduled_collection()
