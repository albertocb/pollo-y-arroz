// This file is required for Expo/React Native SQLite migrations - https://orm.drizzle.team/quick-sqlite/expo

import journal from './meta/_journal.json';
import m0000 from './0000_initial.sql';
import m0001 from './0001_v0_1.sql';
import m0002 from './0002_v0_2.sql';
import m0003 from './0003_v0_2_scale.sql';
import m0004 from './0004_patterns.sql';
import m0005 from './0005_patterns_since.sql';
import m0006 from './0006_incomplete_days.sql';
import m0007 from './0007_fiber.sql';
import m0008 from './0008_pack_grams.sql';
import m0009 from './0009_intakes.sql';
import m0010 from './0010_shopping.sql';
import m0011 from './0011_training_split.sql';
import m0012 from './0012_allergens.sql';
import m0013 from './0013_liquids.sql';
import m0014 from './0014_receipt_purchases.sql';
import m0015 from './0015_recipe_stages.sql';

  export default {
    journal,
    migrations: {
      m0000,
m0001,
m0002,
m0003,
m0004,
m0005,
m0006,
m0007,
m0008,
m0009,
m0010,
m0011,
m0012,
m0013,
m0014,
m0015
    }
  }
  