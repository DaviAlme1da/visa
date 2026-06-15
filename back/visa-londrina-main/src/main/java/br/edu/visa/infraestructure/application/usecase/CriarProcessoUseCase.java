package br.edu.visa.infraestructure.application.usecase;

import br.edu.visa.infraestructure.domain.entity.Processo;
import br.edu.visa.infraestructure.domain.repository.ProcessoRepository;
import org.springframework.stereotype.Service;

@Service
public class CriarProcessoUseCase {

    private final ProcessoRepository processoRepository;

    public CriarProcessoUseCase(ProcessoRepository processoRepository) {
        this.processoRepository = processoRepository;
    }

    public Processo executar(String cnpj, String nomeEmpresa) {
        processoRepository.buscarPorCnpj(cnpj).ifPresent(p -> {
            throw new IllegalStateException("Já existe um processo ativo para o CNPJ: " + cnpj);
        });

        Processo processo = new Processo(cnpj, nomeEmpresa);
        return processoRepository.salvar(processo);
    }
}
