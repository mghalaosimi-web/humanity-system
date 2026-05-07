import 'dart:convert';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter/foundation.dart';
import '../storage/database_helper.dart';
import '../api/api_client.dart';

class SyncManager {
  static final SyncManager instance = SyncManager._init();
  bool _isSyncing = false;

  SyncManager._init() {
    // Listen to network changes
    Connectivity().onConnectivityChanged.listen((ConnectivityResult result) {
      if (result != ConnectivityResult.none) {
        syncPendingActions();
      }
    });
  }

  Future<void> syncPendingActions() async {
    if (_isSyncing) return;
    
    final connectivityResult = await Connectivity().checkConnectivity();
    if (connectivityResult == ConnectivityResult.none) return;

    _isSyncing = true;
    try {
      final actions = await DatabaseHelper.instance.getPendingActions();
      
      for (var action in actions) {
        final id = action['id'] as int;
        final actionType = action['action'] as String;
        final payloadStr = action['payload'] as String;
        final payload = jsonDecode(payloadStr);

        bool success = await _processAction(actionType, payload);

        if (success) {
          await DatabaseHelper.instance.removePendingAction(id);
        } else {
          await DatabaseHelper.instance.markActionFailed(id);
        }
      }
    } catch (e) {
      debugPrint('Sync Error: $e');
    } finally {
      _isSyncing = false;
    }
  }

  Future<bool> _processAction(String action, Map<String, dynamic> payload) async {
    try {
      switch (action) {
        case 'CREATE_PATIENT':
          await ApiClient.instance.post('/api/patients', data: payload);
          return true;
        case 'CREATE_CASE':
          await ApiClient.instance.post('/api/cases', data: payload);
          return true;
        case 'DISPENSE_MEDICINE':
          await ApiClient.instance.post('/api/pharmacy/dispense', data: payload);
          return true;
        case 'ADD_EXPENSE':
          await ApiClient.instance.post('/api/finance/expenses', data: payload);
          return true;
        default:
          return false;
      }
    } catch (e) {
      debugPrint('Failed to process action $action: $e');
      return false;
    }
  }

  Future<void> queueAction(String action, Map<String, dynamic> payload) async {
    await DatabaseHelper.instance.addPendingAction(action, jsonEncode(payload));
    syncPendingActions(); // Try syncing immediately
  }
}
