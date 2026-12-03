import 'package:flutter/material.dart';

/// Shown on every screen that uses simulated ZRA data (BR-12).
class SimulationBadge extends StatelessWidget {
  const SimulationBadge({super.key});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: Colors.orange.shade100,
        border: Border.all(color: Colors.orange.shade700),
        borderRadius: BorderRadius.circular(4),
      ),
      child: Text(
        'SIMULATION',
        style: TextStyle(
          color: Colors.orange.shade900,
          fontWeight: FontWeight.bold,
          fontSize: 12,
        ),
      ),
    );
  }
}
