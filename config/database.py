import os
import pymongo
from pymongo import MongoClient

class DatabaseConfig:
    def __init__(self):
        self.mongodb_uri = os.getenv('MONGODB_URI', 'mongodb://localhost:27017/')
        self.database_name = os.getenv('DATABASE_NAME', 'air_quality_db')
        self.client = None
        self.db = None
    
    def connect(self):
        """Establish database connection"""
        try:
            self.client = MongoClient(self.mongodb_uri)
            self.db = self.client[self.database_name]
            # Test connection
            self.client.admin.command('ping')
            print("Connected to MongoDB successfully!")
            return self.db
        except Exception as e:
            print(f"Failed to connect to MongoDB: {e}")
            return None
    
    def get_collection(self, collection_name: str):
        """Get a specific collection"""
        if self.db is None:
            self.connect()
        return self.db[collection_name]
    
    def close_connection(self):
        """Close database connection"""
        if self.client:
            self.client.close()

# Global database instance
db_config = DatabaseConfig()
