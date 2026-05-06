import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/api/api_client.dart';
import '../models/patient.dart';

class PatientRepository {
  final ApiClient _apiClient;

  PatientRepository(this._apiClient);

  Future<List<Patient>> getPatients() async {
    final response = await _apiClient.get('/api/patients');
    // Assuming response['data'] contains the array
    final List<dynamic> data = response['data'] ?? [];
    return data.map((json) => Patient.fromJson(json)).toList();
  }
}

// Provider for Repository
final patientRepositoryProvider = Provider<PatientRepository>((ref) {
  return PatientRepository(ApiClient.instance);
});
