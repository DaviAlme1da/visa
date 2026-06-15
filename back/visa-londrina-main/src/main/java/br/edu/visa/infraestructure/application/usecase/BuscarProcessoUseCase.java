package br.edu.visa.infraestructure.application.usecase;

import br.edu.visa.infraestructure.domain.entity.Processo;
import br.edu.visa.infraestructure.domain.repository.ProcessoRepository;
import org.springframework.stereotype.Service;

@Service
public class BuscarProcessoUseCase {

    private final ProcessoRepository processoRepository;

    public BuscarProcessoUseCase(ProcessoRepository processoRepository) {
        this.processoRepository = processoRepository;
    }

    public Processo executar(Long id) {
        return processoRepository.buscarPorId(id)
            .orElseThrow(() -> new IllegalArgumentException("Processo não encontrado: " + id));
    }
}
