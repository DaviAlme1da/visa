package br.edu.visa.infraestructure.application.usecase;

import java.util.List;

import org.springframework.stereotype.Service;

import br.edu.visa.infraestructure.domain.entity.Processo;
import br.edu.visa.infraestructure.domain.repository.ProcessoRepository;

@Service
public class ListarProcessosUseCase {

    private final ProcessoRepository processoRepository;

    public ListarProcessosUseCase(ProcessoRepository processoRepository) {
        this.processoRepository = processoRepository;
    }

    public List<Processo> executar() {
        return processoRepository.listarTodos();
    }
}
