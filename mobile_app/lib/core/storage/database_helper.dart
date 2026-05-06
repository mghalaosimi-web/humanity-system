import 'package:sqflite/sqflite.dart';
import 'package:path/path.dart';

class DatabaseHelper {
  static final DatabaseHelper instance = DatabaseHelper._init();
  static Database? _database;

  DatabaseHelper._init();

  Future<Database> get database async {
    if (_database != null) return _database!;
    _database = await _initDB('erp_offline.db');
    return _database!;
  }

  Future<Database> _initDB(String filePath) async {
    final dbPath = await getDatabasesPath();
    final path = join(dbPath, filePath);

    return await openDatabase(
      path,
      version: 1,
      onCreate: _createDB,
    );
  }

  Future _createDB(Database db, int version) async {
    const idType = 'INTEGER PRIMARY KEY AUTOINCREMENT';
    const textType = 'TEXT NOT NULL';
    const textNullableType = 'TEXT';
    const intType = 'INTEGER NOT NULL';

    // 1. Pending Actions (Sync Queue)
    await db.execute('''
CREATE TABLE pending_actions (
  id $idType,
  action $textType,
  payload $textType,
  createdAt $textType,
  status $textType
)
''');

    // 2. Cache Table (Key-Value)
    await db.execute('''
CREATE TABLE cache_data (
  key $textType PRIMARY KEY,
  data $textType,
  updatedAt $textType
)
''');
  }

  // Generic Cache Methods
  Future<void> saveCache(String key, String data) async {
    final db = await instance.database;
    await db.insert(
      'cache_data',
      {'key': key, 'data': data, 'updatedAt': DateTime.now().toIso8601String()},
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<String?> getCache(String key) async {
    final db = await instance.database;
    final maps = await db.query(
      'cache_data',
      columns: ['data'],
      where: 'key = ?',
      whereArgs: [key],
    );

    if (maps.isNotEmpty) {
      return maps.first['data'] as String;
    }
    return null;
  }

  // Sync Queue Methods
  Future<void> addPendingAction(String action, String payload) async {
    final db = await instance.database;
    await db.insert('pending_actions', {
      'action': action,
      'payload': payload,
      'createdAt': DateTime.now().toIso8601String(),
      'status': 'pending',
    });
  }

  Future<List<Map<String, dynamic>>> getPendingActions() async {
    final db = await instance.database;
    return await db.query('pending_actions', where: 'status = ?', whereArgs: ['pending'], orderBy: 'createdAt ASC');
  }

  Future<void> removePendingAction(int id) async {
    final db = await instance.database;
    await db.delete('pending_actions', where: 'id = ?', whereArgs: [id]);
  }

  Future<void> markActionFailed(int id) async {
    final db = await instance.database;
    await db.update('pending_actions', {'status': 'failed'}, where: 'id = ?', whereArgs: [id]);
  }
}
