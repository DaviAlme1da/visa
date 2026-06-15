package br.edu.visa.infraestructure.infraestructure.persistence.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Component;

import br.edu.visa.infraestructure.domain.entity.Processo;
import br.edu.visa.infraestructure.domain.repository.ProcessoRepository;
import br.edu.visa.infraestructure.infraestructure.persistence.entity.ProcessoJpa;
import br.edu.visa.infraestructure.infraestructure.persistence.mapper.ProcessoMapper;

@Component
public class ProcessoRepositoryImpl implements ProcessoRepository {

    private final ProcessoJpaRepository jpaRepository;
    private final ProcessoMapper mapper;

    public ProcessoRepositoryImpl(ProcessoJpaRepository jpaRepository, ProcessoMapper mapper) {
        this.jpaRepository = jpaRepository;
        this.mapper = mapper;
    }

    @Override
    public Processo salvar(Processo processo) {
        ProcessoJpa jpa = mapper.paraJpa(processo);
        ProcessoJpa salvo = jpaRepository.save(jpa);
        return mapper.paraDominio(salvo);
    }

    @Override
    public Optional<Processo> buscarPorId(Long id) {
        return jpaRepository.findById(id).map(mapper::paraDominio);
    }

    @Override
    public Optional<Processo> buscarPorCnpj(String cnpj) {
        return jpaRepository.findByNumeroCnpj(cnpj).map(mapper::paraDominio);
    }

    @Override
    public List<Processo> listarTodos() {
        return jpaRepository.findAll().stream()
                .map(mapper::paraDominio)
                .toList();
    }

    @Override
    public void deletar(Long id) {
        jpaRepository.deleteById(id);
    }
}
