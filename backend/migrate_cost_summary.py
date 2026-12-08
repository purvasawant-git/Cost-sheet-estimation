import sqlite3, os

for db_path in ['travel_cost_sheet.db', 'backend/travel_cost_sheet.db']:
    if os.path.exists(db_path):
        print('Migrating', db_path)
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        cursor.execute('PRAGMA table_info(trip_cost_summaries)')
        cols = [r[1] for r in cursor.fetchall()]
        new_cols = [
            ('margin_type', "VARCHAR(20) DEFAULT 'percentage'"),
            ('quoted_cost', 'NUMERIC(14,2) DEFAULT 0.0'),
            ('tcs_type', "VARCHAR(20) DEFAULT 'percentage'"),
            ('bucket_foreign_amount', 'NUMERIC(14,2) DEFAULT 0.0'),
            ('bucket_inr_amount', 'NUMERIC(14,2) DEFAULT 0.0'),
            ('net_profit', 'NUMERIC(14,2) DEFAULT 0.0'),
            ('payable_count', 'INTEGER DEFAULT 0'),
            ('cost_per_payable_pax', 'NUMERIC(14,2) DEFAULT 0.0'),
        ]
        for col_name, col_type in new_cols:
            if col_name not in cols:
                print(f'Adding {col_name} to {db_path}')
                cursor.execute(f'ALTER TABLE trip_cost_summaries ADD COLUMN {col_name} {col_type}')
        conn.commit()
        conn.close()
print('Both databases migrated successfully!')
