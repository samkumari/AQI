"""Seed the database with hourly air-quality measurements from Open-Meteo."""

import argparse
import os

from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))

from services.openmeteo_service import seed_historical_data


def main():
    parser = argparse.ArgumentParser(
        description="Seed hourly AQ and weather data from the free Open-Meteo APIs"
    )
    parser.add_argument(
        "--days",
        type=int,
        default=30,
        help="Number of recent days to fetch (1-30; default: 30)",
    )
    parser.add_argument(
        "--remove-synthetic-data",
        action="store_true",
        help="Delete legacy records labelled 'Sample Data' or 'Generated' before seeding",
    )
    args = parser.parse_args()

    if not 1 <= args.days <= 30:
        parser.error("--days must be between 1 and 30")

    if args.remove_synthetic_data:
        from config.database import db_config

        db = db_config.connect()
        if db is None:
            raise RuntimeError("Could not connect to MongoDB")
        result = db["air_quality_measurements"].delete_many(
            {"data_source": {"$in": ["Sample Data", "Generated"]}}
        )
        print("Removed {} legacy synthetic measurements.".format(result.deleted_count))

    results = seed_historical_data(days=args.days)
    total_fetched = sum(result.get("fetched", 0) for result in results.values())
    total_stored = sum(result.get("stored", 0) for result in results.values())
    failures = {
        city: result["error"]
        for city, result in results.items()
        if result.get("error")
    }

    print(
        "Open-Meteo seed finished: {} measurements fetched, {} stored across {} cities."
        .format(total_fetched, total_stored, len(results))
    )
    if failures:
        for city, error in failures.items():
            print("{}: {}".format(city, error))
        raise SystemExit(1)


if __name__ == "__main__":
    main()
