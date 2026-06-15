package br.edu.visa.infraestructure.domain.repository;

import br.edu.visa.infraestructure.domain.entity.Processo;

import java.util.List;
import java.util.Optional;

public interface ProcessoRepository {

    Processo salvar(Processo processo);

    Optional<Processo> buscarPorId(Long id);

    Optional<Processo> buscarPorCnpj(String cnpj);

    List<Processo> listarTodos();

    void deletar(Long id);
}
