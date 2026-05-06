import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/patient.dart';
import '../repositories/patient_repository.dart';

class PatientController extends StateNotifier<AsyncValue<List<Patient>>> {
  final PatientRepository _repository;

  PatientController(this._repository) : super(const AsyncValue.loading()) {
    fetchPatients();
  }

  Future<void> fetchPatients() async {
    state = const AsyncValue.loading();
    try {
      final patients = await _repository.getPatients();
      state = AsyncValue.data(patients);
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }

  // Example of adding a local optimistic update before syncing
  void addOptimisticPatient(Patient patient) {
    if (state is AsyncData) {
      final currentList = state.value ?? [];
      state = AsyncValue.data([patient, ...currentList]);
    }
  }
}

// Provider for Controller
final patientControllerProvider = StateNotifierProvider<PatientController, AsyncValue<List<Patient>>>((ref) {
  final repository = ref.watch(patientRepositoryProvider);
  return PatientController(repository);
});
