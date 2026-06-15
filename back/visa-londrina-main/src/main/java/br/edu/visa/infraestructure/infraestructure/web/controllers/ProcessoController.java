package br.edu.visa.infraestructure.infraestructure.web.controllers;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import br.edu.visa.infraestructure.application.dto.Dtos;
import br.edu.visa.infraestructure.application.usecase.BuscarProcessoUseCase;
import br.edu.visa.infraestructure.application.usecase.CriarProcessoUseCase;
import br.edu.visa.infraestructure.application.usecase.ListarProcessosUseCase;
import br.edu.visa.infraestructure.domain.entity.Processo;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;


@RestController
@RequiredArgsConstructor
@RequestMapping("/api/processos")
@CrossOrigin(origins = "*")
public class ProcessoController {

    private final CriarProcessoUseCase   criarProcesso;
    private final ListarProcessosUseCase listarProcessos;
    private final BuscarProcessoUseCase  buscarProcesso;

    @PostMapping
    public ResponseEntity<Dtos.ProcessoResponse> criar(@Valid @RequestBody Dtos.CriarProcessoRequest request) {
        Processo processo = criarProcesso.executar(request.cnpj(), request.nomeEmpresa());
        return ResponseEntity.status(HttpStatus.CREATED).body(Dtos.ProcessoResponse.de(processo));
    }

    @GetMapping
    public ResponseEntity<Dtos.ListaProcessosResponse> listar() {
        List<Dtos.ProcessoResponse> lista = listarProcessos.executar().stream()
            .map(Dtos.ProcessoResponse::de)
            .toList();
        return ResponseEntity.ok(new Dtos.ListaProcessosResponse(lista, lista.size()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Dtos.ProcessoResponse> buscar(@PathVariable Long id) {
        Processo processo = buscarProcesso.executar(id);
        return ResponseEntity.ok(Dtos.ProcessoResponse.de(processo));
    }
}
